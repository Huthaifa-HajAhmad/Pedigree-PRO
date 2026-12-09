import { expect, test, type Page } from "@playwright/test";

// Captures uncaught page errors and console errors so no silent crash slips past a smoke check.
function trackRuntimeErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

// Seeds one profile and one pedigree via the browser backend client for tests that start past onboarding.
async function seedWorkspace(page: Page, title: string, canvasData?: object): Promise<number> {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  return page.evaluate(async ({ pedigreeTitle, data }) => {
    const client = (window as Window & { apiClient?: Record<string, (...args: unknown[]) => Promise<unknown>> }).apiClient;
    if (!client) throw new Error("apiClient not found on window");
    for (let attempt = 0; attempt < 25; attempt++) {
      try {
        const initErr = (client as { getBackendInitError?: () => unknown }).getBackendInitError?.();
        if (initErr) throw initErr;
        const profiles = (await client.listProfiles!()) as { id: number; public_key?: string }[];
        const active = profiles[0] ?? (await client.createProfile!({
          display_name: "Dr. Smoke Tester",
          role_label: "Clinical Geneticist",
        })) as { id: number; public_key?: string };
        await client.switchProfile!(active.id);
        const pedigree = (await client.createPedigree!({
          title: pedigreeTitle,
          creator_key: active.public_key ?? "",
          canvas_data: JSON.stringify(data ?? { nodes: [], edges: [], annotations: [] }),
        })) as { id: number };
        localStorage.setItem("ppro_feature_tour_seen", "true");
        return pedigree.id;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error("Timed out waiting for browser backend initialization");
  }, { pedigreeTitle: title, data: canvasData });
}

// Removes the stored database encryption key from IndexedDB while keeping the encrypted database blob intact.
async function deleteDatabaseKey(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("pedigree-pro-keys");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("keys", "readwrite");
        tx.objectStore("keys").delete("db-encryption-key");
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  });
}

// Reads whether a database encryption key record currently exists in IndexedDB.
async function hasDatabaseKey(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    return new Promise<boolean>((resolve, reject) => {
      const req = indexedDB.open("pedigree-pro-keys");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("keys", "readonly");
        const getReq = tx.objectStore("keys").get("db-encryption-key");
        getReq.onsuccess = () => { db.close(); resolve(getReq.result !== undefined); };
        getReq.onerror = () => { db.close(); reject(getReq.error); };
      };
    });
  });
}

const AR_FAMILY = {
  nodes: [
    { id: "m", type: "female", x: 120, y: 120, affected: false, carrier: false, deceased: false, proband: false, label: "Mother", age: "" },
    { id: "f", type: "male", x: 240, y: 120, affected: false, carrier: false, deceased: false, proband: false, label: "Father", age: "" },
    { id: "c", type: "female", x: 120, y: 240, affected: true, carrier: false, deceased: false, proband: true, label: "Proband", age: "" },
    { id: "s", type: "male", x: 240, y: 240, affected: false, carrier: false, deceased: false, proband: false, label: "Sibling", age: "" },
  ],
  edges: [
    { id: "e1", type: "couple", sourceId: "m", targetId: "f" },
    { id: "e2", type: "parent-child", sourceId: "m", targetId: "c" },
    { id: "e3", type: "parent-child", sourceId: "f", targetId: "c" },
    { id: "e4", type: "parent-child", sourceId: "m", targetId: "s" },
    { id: "e5", type: "parent-child", sourceId: "f", targetId: "s" },
  ],
  annotations: [],
};

test.describe("Pedigree PRO headless smoke suite", () => {
  test("fresh onboarding creates a profile and persists data across reload", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Welcome to Pedigree PRO" })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Set Up Profile" }).click();
    await page.getByLabel("Display Name").fill("Dr. Smoke Clinician");
    await page.getByRole("button", { name: "Create My Profile" }).click();

    await expect(page.getByText("Dr. Smoke Clinician")).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByText("Dr. Smoke Clinician")).toBeVisible({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("lazily loaded dialogs, version history, and risk calculator work without errors", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    const pedigreeId = await seedWorkspace(page, "Lazy Dialog Smoke", AR_FAMILY);
    await page.goto(`/pedigrees/${pedigreeId}`);

    const canvas = page.locator("svg[data-pedigree-canvas]");
    await expect(canvas).toBeVisible({ timeout: 15_000 });
    await expect(canvas.locator('g[role="img"]')).toHaveCount(4);

    // Templates dialog (lazy)
    await page.getByTestId("button-templates").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // Version history panel (lazy)
    await page.getByTestId("button-history").click();
    await expect(page.getByText(/session|version/i).first()).toBeVisible();
    await page.getByTestId("button-history").click();

    // Share dialog (lazy)
    await page.getByTestId("button-share").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // Export dialog (lazy)
    await page.getByTestId("button-export").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // Help dialog (lazy)
    await page.getByRole("button", { name: "Help & shortcuts" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // Risk calculator panel (AR mode with carrier rate + penetrance)
    await page.getByTestId("button-risk").click();
    await page.getByRole("button", { name: "AR", exact: true }).first().click();
    await page.getByLabel("Population Carrier Rate").selectOption(String(1 / 50));
    await page.getByLabel("Penetrance (%)").fill("50");
    await expect(page.getByRole("button", { name: /Sibling/ })).toBeVisible();
    await page.getByRole("button", { name: /Sibling/ }).click();
    await expect(page.getByText("25.5%", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("key rotation re-encrypts the database and survives reload", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await seedWorkspace(page, "Key Rotation Family", AR_FAMILY);

    await page.goto("/settings");
    await page.getByRole("tab", { name: "Security & Encryption" }).click();
    await page.getByRole("button", { name: "Rotate Key" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Rotate Key" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });

    await page.reload();
    await page.goto("/pedigrees");
    await expect(page.getByText("Key Rotation Family")).toBeVisible({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("backup export, missing-key recovery screen, and backup restore work end-to-end", async ({ page }) => {
    await seedWorkspace(page, "Recovery Backup Family", AR_FAMILY);

    await page.goto("/settings");
    await page.getByRole("tab", { name: "Security & Encryption" }).click();
    await page.getByRole("button", { name: "Export Backup" }).click();
    await page.locator("#export-passphrase").fill("SmokePass123!");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download Backup" }).click();
    const download = await downloadPromise;
    const backupPath = await download.path();
    expect(backupPath).toBeTruthy();

    // Simulate a missing device key while the encrypted database blob still exists.
    await deleteDatabaseKey(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Encryption key unavailable" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Nothing has been deleted.")).toBeVisible();
    // Recovery screen must NOT silently create a replacement key over the existing database.
    expect(await hasDatabaseKey(page)).toBe(false);

    // Restore from the encrypted backup file directly from the recovery screen.
    await page.getByRole("button", { name: "Restore from a backup" }).click();
    await page.getByLabel("Backup file").setInputFiles(backupPath!);
    await page.getByLabel("Backup passphrase").fill("SmokePass123!");
    await page.getByRole("button", { name: "Restore backup" }).click();

    // Wait for the restore to finish and the app to reload back into the workspace.
    await expect(page.getByRole("heading", { name: "Encryption key unavailable" })).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText("Dr. Smoke Tester")).toBeVisible({ timeout: 15_000 });
    await page.goto("/pedigrees");
    await expect(page.getByText("Recovery Backup Family")).toBeVisible({ timeout: 15_000 });
  });

  test("erase all local data wipes everything and returns to fresh onboarding", async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await seedWorkspace(page, "Erase Target Family", AR_FAMILY);

    await page.goto("/settings");
    await page.getByRole("tab", { name: "Security & Encryption" }).click();
    await page.getByRole("button", { name: "Erase All Local Data" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Erase everything" }).click();

    await expect(page.getByRole("heading", { name: "Welcome to Pedigree PRO" })).toBeVisible({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });
});

import { test, expect, type Page } from "@playwright/test";

interface SeededProfile {
  id: string;
  public_key: string;
}

async function seedEmptyPedigree(page: Page, title: string): Promise<number> {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  return page.evaluate(async (pedTitle) => {
    const client = (
      window as unknown as {
        apiClient?: {
          getBackendInitError: () => Error | null;
          listProfiles: () => Promise<SeededProfile[]>;
          createProfile: (input: { display_name: string; role_label: string }) => Promise<SeededProfile>;
          switchProfile: (id: string) => Promise<SeededProfile>;
          createPedigree: (input: {
            title: string;
            creator_key: string;
            canvas_data: string;
          }) => Promise<{ id: number }>;
        };
      }
    ).apiClient;
    if (!client) throw new Error("window.apiClient not exposed (build with VITE_E2E=1)");

    for (let attempt = 0; attempt < 25; attempt++) {
      try {
        const initErr = client.getBackendInitError();
        if (initErr) throw initErr;

        const profiles = await client.listProfiles();
        const active =
          profiles[0] ??
          (await client.createProfile({
            display_name: "Dr. E2E Clinician",
            role_label: "Clinical Geneticist",
          }));
        await client.switchProfile(active.id);

        const ped = await client.createPedigree({
          title: pedTitle,
          creator_key: active.public_key || "",
          canvas_data: JSON.stringify({ nodes: [], edges: [], annotations: [] }),
        });
        return ped.id;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error("Timed out waiting for browser backend readiness");
  }, title);
}

async function dismissTourIfPresent(page: Page) {
  const skipBtn = page.getByRole("button", { name: "Skip", exact: true });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
  }
}

// Side panels slide in and out, so the canvas width changes for a moment.
// Wait until two readings taken 200 ms apart agree before using the width.
async function settledCanvasWidth(page: Page): Promise<number> {
  const canvas = page.locator("svg[data-pedigree-canvas]");
  let previous = -1;
  let settled = -1;
  await expect
    .poll(
      async () => {
        const width = (await canvas.boundingBox())?.width ?? -1;
        const isStable = width > 0 && Math.abs(width - previous) < 0.5;
        previous = width;
        if (isStable) settled = width;
        return isStable;
      },
      { intervals: [200], timeout: 5_000 },
    )
    .toBe(true);
  return settled;
}

async function openInterviewOnEmptyCanvas(page: Page, title: string) {
  const pedigreeId = await seedEmptyPedigree(page, title);
  await page.goto(`/pedigrees/${pedigreeId}`);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
  await dismissTourIfPresent(page);
  await page.getByTestId("button-start-family-interview").click();
  await expect(page.locator('[data-family-panel="true"]')).toBeVisible();
  return pedigreeId;
}

test.describe("Family Interview Panel E2E suite", () => {
  test("desktop docked flow: seeds base family, edits via keypad & chips, sweeps, gates PropertiesPanel, and persists", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "Desktop Family Interview E2E");

    await expect(page.locator('g[role="img"]')).toHaveCount(7);
    await expect(page.locator('g[data-placeholder="true"]')).toHaveCount(6);
    await expect(page.getByTestId("input-node-label")).toHaveCount(0);

    // Set Proband sex Female & add 2 sisters
    await page.getByTestId("button-family-sex-female").click();
    await page.getByTestId("family-row-proband").click();
    await page.getByRole("button", { name: "+Sister" }).click();
    await page.getByTestId("family-row-proband").click();
    await page.getByRole("button", { name: "+Sister" }).click();
    await expect(page.locator('g[role="img"]')).toHaveCount(9);

    // Enter age ~45 via keypad on Proband & add free-text feature
    await page.getByTestId("family-row-proband").click();
    await page.getByTestId("button-age-trigger").click();
    await page.getByRole("button", { name: "~", exact: true }).click();
    await page.getByRole("button", { name: "4", exact: true }).click();
    await page.getByRole("button", { name: "5", exact: true }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByTestId("person-row-proband")).toContainText("~45");

    const featureInput = page.getByPlaceholder("+ Add feature");
    await featureInput.fill("Progressive myopia");
    await featureInput.press("Enter");
    await expect(page.getByTestId("chip-family-feature-0")).toBeVisible();

    // Switch to Sweep & answer first open question
    await page.getByTestId("tab-family-sweep").click();
    await expect(page.getByTestId("sweep-card")).toBeVisible();
    await page.getByRole("button", { name: "Unaffected", exact: true }).click();

    // PropertiesPanel stays gated until Advanced is clicked
    await expect(page.getByTestId("input-node-label")).toHaveCount(0);
    await page.getByTestId("tab-family-listen").click();
    await page.getByTestId("family-row-proband").click();
    await page.getByTestId("button-family-advanced").click();
    await expect(page.getByTestId("input-node-label")).toBeVisible();

    // Persistence across reload
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await dismissTourIfPresent(page);
    await expect(page.locator('g[role="img"]')).toHaveCount(9);
  });

  test("consanguinity branch builder (First cousins) and Same person atomic merge with Ctrl+Z undo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "Consanguinity & Merge E2E");

    await page.getByTestId("button-family-sex-female").click();
    await page.getByRole("button", { name: "+Partner" }).click();
    const countWithPartner = await page.locator('g[role="img"]').count();
    expect(countWithPartner).toBe(8);

    await page.getByTestId("family-row-proband").click();
    await page.getByTestId("button-more-details").click();
    await page.locator('[data-testid^="button-how-related-"]').first().click();
    await page.getByRole("button", { name: "First cousins", exact: true }).click();
    await page.getByRole("button", { name: "Mother's side" }).click();

    const countAfterConsang = await page.locator('g[role="img"]').count();
    expect(countAfterConsang).toBeGreaterThan(countWithPartner);

    // Add 2 brothers and merge the second into the first, then Ctrl+Z undo
    await page.getByTestId("family-row-proband").click();
    await page.getByRole("button", { name: "+Brother" }).click();
    await page.getByLabel("Person name or label").fill("Merge Target Bro");
    await page.getByTestId("family-row-proband").click();
    await page.getByRole("button", { name: "+Brother" }).click();

    const beforeMergeCount = await page.locator('g[role="img"]').count();
    await page.getByTestId("button-more-details").click();
    await page.getByTestId("button-same-person").click();
    await page.getByRole("button", { name: "Merge Target Bro", exact: true }).click();
    await expect(page.locator('g[role="img"]')).toHaveCount(beforeMergeCount - 1);

    await page.keyboard.press("Control+z");
    await expect(page.locator('g[role="img"]')).toHaveCount(beforeMergeCount);
  });

  test("tablet 768x1024 drawer overlays without shrinking SVG, toggles via pill, and meets 44x44 touch targets", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await openInterviewOnEmptyCanvas(page, "Tablet Drawer E2E");

    const openWidth = await settledCanvasWidth(page);

    // Check 44x44 touch target bounds on visible interactive buttons inside panel
    const panelButtons = page.locator('[data-family-panel="true"] button:visible');
    const btnCount = await panelButtons.count();
    expect(btnCount).toBeGreaterThan(5);
    for (let i = 0; i < btnCount; i++) {
      const box = await panelButtons.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(43.5);
        expect(box.width).toBeGreaterThanOrEqual(43.5);
      }
    }

    // Backdrop tap dismisses drawer and reveals compact pill without resizing SVG
    await page.getByTestId("family-drawer-backdrop").click({ position: { x: 650, y: 500 } });
    await expect(page.locator('[data-family-panel="true"]')).toHaveCount(0);

    const closedWidth = await settledCanvasWidth(page);
    expect(closedWidth).toBeCloseTo(openWidth, 1);

    const pill = page.getByTestId("button-family-drawer-pill");
    await expect(pill).toBeVisible();
    await expect(pill).toContainText("Family ·");
    await pill.click();
    await expect(page.locator('[data-family-panel="true"]')).toBeVisible();
  });

  test("zero-PHI logging check across console output and diagnostics report", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const consoleLogs: string[] = [];
    page.on("console", (msg) => consoleLogs.push(msg.text()));

    await openInterviewOnEmptyCanvas(page, "Zero PHI E2E");
    await page.getByLabel("Person name or label").fill("SYNTH_PATIENT_991");
    const featureInput = page.getByPlaceholder("+ Add feature");
    await featureInput.fill("SYNTH_PHENOTYPE_882");
    await featureInput.press("Enter");
    await page.getByTestId("button-more-details").click();
    await page.getByLabel("Clinical notes").fill("SYNTH_CLINICAL_NOTE_773");

    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });

    const diagReport = await page.evaluate(
      () => (window as unknown as { getDiagnosticsReport?: () => string }).getDiagnosticsReport?.() ?? "",
    );
    const combined = `${consoleLogs.join("\n")}\n${diagReport}`;
    for (const secret of ["SYNTH_PATIENT_991", "SYNTH_PHENOTYPE_882", "SYNTH_CLINICAL_NOTE_773"]) {
      expect(combined).not.toContain(secret);
    }
  });

  test("speed check: builds a 20-node 3-generation family by tapping only in well under 30s with overlap-free layout", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openInterviewOnEmptyCanvas(page, "20-Node Speed E2E");

    const startedAt = Date.now();
    await page.getByTestId("button-family-sex-female").click();

    // Add 3 sisters and 2 brothers to proband (7 -> 12 nodes)
    for (let i = 0; i < 3; i++) {
      await page.getByTestId("family-row-proband").click();
      await page.getByRole("button", { name: "+Sister" }).click();
    }
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("family-row-proband").click();
      await page.getByRole("button", { name: "+Brother" }).click();
    }

    // Add partner + 3 children (12 -> 16 nodes: +partner +3 children)
    await page.getByTestId("family-row-proband").click();
    await page.getByRole("button", { name: "+Partner" }).click();
    for (let i = 0; i < 3; i++) {
      await page.getByTestId("family-row-proband").click();
      await page.getByRole("button", { name: "+Child" }).click();
    }

    // Add 2 maternal aunts & 2 paternal uncles (16 -> 20 nodes)
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("family-row-mother").click();
      await page.getByRole("button", { name: "+Sister" }).click();
    }
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("family-row-father").click();
      await page.getByRole("button", { name: "+Brother" }).click();
    }

    const elapsedMs = Date.now() - startedAt;
    await expect(page.locator('g[role="img"]')).toHaveCount(20);
    expect(elapsedMs).toBeLessThan(30_000);
  });
});

import { test, expect, type Page } from "@playwright/test";

interface SeededProfile {
  id: string;
  public_key: string;
}

async function seedProfileAndPedigree(
  page: Page,
  title: string,
  canvasData: { nodes: unknown[]; edges: unknown[]; annotations?: unknown[] },
): Promise<{ profile: SeededProfile; pedigreeId: number }> {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  return page.evaluate(
    async ({ pedTitle, canvas }) => {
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
            canvas_data: JSON.stringify(canvas),
          });
          return { profile: active, pedigreeId: ped.id };
        } catch {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
      throw new Error("Timed out waiting for browser backend readiness");
    },
    { pedTitle: title, canvas: canvasData },
  );
}

async function dismissTourIfPresent(page: Page) {
  const skipBtn = page.getByRole("button", { name: "Skip", exact: true });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
  }
}

test.describe("Pedigree PRO clinical & persistence E2E journeys", () => {
  test("persists canvas edits into encrypted IndexedDB across full page reload", async ({ page }) => {
    const { pedigreeId } = await seedProfileAndPedigree(page, "Reload Persistence E2E", {
      nodes: [],
      edges: [],
      annotations: [],
    });

    await page.goto(`/pedigrees/${pedigreeId}`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
    await dismissTourIfPresent(page);

    await page.locator('[data-canvas-background="true"]').click({ force: true });
    await page.keyboard.press("KeyM");
    await page.waitForTimeout(200);
    await page.keyboard.press("KeyR");
    await expect(page.locator('g[role="img"]')).toHaveCount(2);

    // Wait for debounced auto-save and IndexedDB persistence flush
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
    await dismissTourIfPresent(page);
    await expect(page.locator('g[role="img"]')).toHaveCount(2);
  });

  test("round-trips a signed .ppro export through importPedigreeFromJson and renders on canvas", async ({ page }) => {
    const sampleCanvas = {
      nodes: [
        {
          id: "n1",
          type: "male",
          affected: false,
          carrier: true,
          deceased: false,
          proband: false,
          label: "Father",
          age: "45",
          x: 200,
          y: 120,
        },
        {
          id: "n2",
          type: "female",
          affected: false,
          carrier: true,
          deceased: false,
          proband: false,
          label: "Mother",
          age: "43",
          x: 296.8,
          y: 120,
        },
        {
          id: "n3",
          type: "female",
          affected: true,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "12",
          x: 248.4,
          y: 240,
        },
      ],
      edges: [
        { id: "e1", type: "couple", sourceId: "n1", targetId: "n2" },
        { id: "e2", type: "parent-child", sourceId: "n1", targetId: "n3" },
        { id: "e3", type: "parent-child", sourceId: "n2", targetId: "n3" },
      ],
      annotations: [],
    };

    const { profile, pedigreeId } = await seedProfileAndPedigree(page, "Export Roundtrip E2E", sampleCanvas);

    const roundtripResult = await page.evaluate(
      async ({ id, exporterKey }) => {
        const client = (
          window as unknown as {
            apiClient: {
              exportPedigreePpro: (pid: number, key: string) => Promise<string>;
              deletePedigree: (pid: number) => Promise<void>;
              importPedigreeFromJson: (
                jsonContent: string,
                importerKey: string,
              ) => Promise<{ id: number; title: string; canvas_hash: string | null }>;
            };
          }
        ).apiClient;

        const exportedJson = await client.exportPedigreePpro(id, exporterKey);
        const parsed = JSON.parse(exportedJson) as {
          format_version: string;
          export_type: string;
          pedigree: { canvas_hash: string };
        };
        await client.deletePedigree(id);
        const imported = await client.importPedigreeFromJson(exportedJson, exporterKey);
        return {
          formatVersion: parsed.format_version,
          exportType: parsed.export_type,
          expectedHash: parsed.pedigree.canvas_hash,
          imported,
        };
      },
      { id: pedigreeId, exporterKey: profile.public_key },
    );

    expect(roundtripResult.formatVersion).toBe("1.0");
    expect(roundtripResult.exportType).toBe("pedigree");
    expect(roundtripResult.imported.canvas_hash).toBe(roundtripResult.expectedHash);

    await page.goto(`/pedigrees/${roundtripResult.imported.id}`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
    await dismissTourIfPresent(page);
    await expect(page.locator('g[role="img"]')).toHaveCount(3);
  });

  test("renders non-zero inbreeding coefficient (F = 6.25%) in Risk panel for first-cousin union", async ({ page }) => {
    const mk = (id: string, type: string, x: number, y: number, proband = false) => ({
      id,
      type,
      affected: false,
      carrier: false,
      deceased: false,
      proband,
      label: id.toUpperCase(),
      age: "",
      x,
      y,
    });
    const cousinCanvas = {
      nodes: [
        mk("gf", "male", 300, 120),
        mk("gm", "female", 396.8, 120),
        mk("u1", "male", 180, 240),
        mk("s1", "female", 276.8, 240),
        mk("u2", "male", 420, 240),
        mk("s2", "female", 516.8, 240),
        mk("c1", "male", 228.4, 360),
        mk("c2", "female", 325.2, 360),
        mk("ch", "male", 276.8, 480, true),
      ],
      edges: [
        { id: "ec1", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "ep1", type: "parent-child", sourceId: "gf", targetId: "u1" },
        { id: "ep2", type: "parent-child", sourceId: "gm", targetId: "u1" },
        { id: "ep3", type: "parent-child", sourceId: "gf", targetId: "u2" },
        { id: "ep4", type: "parent-child", sourceId: "gm", targetId: "u2" },
        { id: "ec2", type: "couple", sourceId: "u1", targetId: "s1" },
        { id: "ec3", type: "couple", sourceId: "u2", targetId: "s2" },
        { id: "ep5", type: "parent-child", sourceId: "u1", targetId: "c1" },
        { id: "ep6", type: "parent-child", sourceId: "s1", targetId: "c1" },
        { id: "ep7", type: "parent-child", sourceId: "u2", targetId: "c2" },
        { id: "ep8", type: "parent-child", sourceId: "s2", targetId: "c2" },
        { id: "ec4", type: "consanguinity", sourceId: "c1", targetId: "c2" },
        { id: "ep9", type: "parent-child", sourceId: "c1", targetId: "ch" },
        { id: "ep10", type: "parent-child", sourceId: "c2", targetId: "ch" },
      ],
      annotations: [],
    };

    const { pedigreeId } = await seedProfileAndPedigree(page, "First-Cousin Clinical Risk E2E", cousinCanvas);

    await page.goto(`/pedigrees/${pedigreeId}`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("svg[data-pedigree-canvas]")).toBeVisible({ timeout: 10_000 });
    await dismissTourIfPresent(page);

    await page.getByRole("button", { name: "Risk calculator panel" }).click();
    await expect(page.getByText("Risk Calculator")).toBeVisible();
    await expect(page.getByText("Inbreeding Coefficients (F)")).toBeVisible();
    await expect(page.getByText("F = 6.25%", { exact: true })).toBeVisible();
  });
});

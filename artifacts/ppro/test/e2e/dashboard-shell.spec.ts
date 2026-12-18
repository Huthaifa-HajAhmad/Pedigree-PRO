import { expect, test, type Page } from "@playwright/test";
import { familyB, seedFamilyB } from "./fixtures/family-b";

interface SeededProfile {
  id: string;
  public_key: string;
}

async function seedDashboardWorkspace(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  await page.evaluate(async () => {
    const client = (
      window as unknown as {
        apiClient?: {
          getBackendInitError: () => Error | null;
          listProfiles: () => Promise<SeededProfile[]>;
          createProfile: (input: { display_name: string; role_label: string }) => Promise<SeededProfile>;
          switchProfile: (id: string) => Promise<SeededProfile>;
          listPedigrees: () => Promise<Array<{ id: number }>>;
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
            display_name: "Dr. Layout Check",
            role_label: "Clinical Geneticist",
          }));
        await client.switchProfile(active.id);

        const existing = await client.listPedigrees();
        if (existing.length === 0) {
          await client.createPedigree({
            title: "BRCA1 Cascade Evaluation",
            creator_key: active.public_key || "",
            canvas_data: JSON.stringify({ nodes: [], edges: [] }),
          });
        }
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error("Timed out waiting for browser backend readiness");
  });

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("quick-new-pedigree")).toBeVisible({ timeout: 10_000 });
}

async function assertShellAndSummaryGeometry(page: Page, viewportHeight: number) {
  // 1. Sidebar version link sits fully inside the viewport (never clipped off bottom)
  const versionLink = page.getByTestId("sidebar-version-link");
  await expect(versionLink).toBeVisible();
  const versionBox = await versionLink.boundingBox();
  expect(versionBox).not.toBeNull();
  expect(versionBox!.y).toBeGreaterThanOrEqual(0);
  expect(versionBox!.y + versionBox!.height).toBeLessThanOrEqual(viewportHeight + 1);

  // 2. The workspace summary line wraps instead of overflowing horizontally
  const summary = page.getByTestId("dashboard-summary");
  await expect(summary).toBeVisible();
  const overflow = await summary.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  // 3. Document root does not scroll vertically (scrolling stays contained inside <main>)
  const docMetrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(docMetrics.scrollHeight).toBeLessThanOrEqual(docMetrics.innerHeight + 1);
}

test.describe("Dashboard shell & responsive geometry", () => {
  for (const viewport of [
    { width: 820, height: 700 },
    { width: 1000, height: 700 },
  ]) {
    test(`keeps sidebar footer visible, summary unclipped, and root unscrollable at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await seedDashboardWorkspace(page);

      // Default narrow desktop state: collapsed rail
      const toggle = page.getByTestId("sidebar-toggle");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await assertShellAndSummaryGeometry(page, viewport.height);

      // Expanded sidebar state after toggling
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await assertShellAndSummaryGeometry(page, viewport.height);
    });
  }

  test("previews the selected pedigree beside the list on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const canvas = familyB();
    const stranger = { ...canvas.nodes[0]!, id: "X1", x: 1200, label: "Unlinked person" };
    const id = await seedFamilyB(page, { ...canvas, nodes: [...canvas.nodes, stranger] });
    await page.goto("/");

    const preview = page.getByTestId("pedigree-preview");
    await expect(preview.getByRole("row", { name: /Unlinked person/ })).toBeVisible({ timeout: 10_000 });
    const chart = await preview
      .getByRole("img", { name: /^Family chart of/ })
      .locator("svg[viewBox]")
      .boundingBox();
    expect(chart!.height).toBeGreaterThan(200);

    const row = page.getByTestId(`recent-pedigree-${id}`);
    await row.click();
    await expect(page).toHaveURL(/\/$/);
    await row.dblclick();
    await expect(page).toHaveURL(new RegExp(`/pedigrees/${id}$`));
  });
});

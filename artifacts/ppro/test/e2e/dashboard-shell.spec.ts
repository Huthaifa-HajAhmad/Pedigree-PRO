import { expect, test, type Page } from "@playwright/test";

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

async function assertShellAndStatGeometry(page: Page, viewportHeight: number) {
  // 1. Sidebar version link sits fully inside the viewport (never clipped off bottom)
  const versionLink = page.getByTestId("sidebar-version-link");
  await expect(versionLink).toBeVisible();
  const versionBox = await versionLink.boundingBox();
  expect(versionBox).not.toBeNull();
  expect(versionBox!.y).toBeGreaterThanOrEqual(0);
  expect(versionBox!.y + versionBox!.height).toBeLessThanOrEqual(viewportHeight + 1);

  // 2. No stat card text overflows horizontally
  const statOverflows = await page.locator('[data-testid="stat-card-sub"]').evaluateAll((elements) =>
    elements.map((el) => ({
      text: el.textContent,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    })),
  );
  expect(statOverflows.length).toBe(4);
  for (const item of statOverflows) {
    expect(item.scrollWidth, `Stat subtitle "${item.text}" overflowed`).toBeLessThanOrEqual(item.clientWidth + 1);
  }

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
    test(`keeps sidebar footer visible, stats unclipped, and root unscrollable at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await seedDashboardWorkspace(page);

      // Default narrow desktop state: collapsed rail
      const toggle = page.getByTestId("sidebar-toggle");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await assertShellAndStatGeometry(page, viewport.height);

      // Expanded sidebar state after toggling
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await assertShellAndStatGeometry(page, viewport.height);
    });
  }
});

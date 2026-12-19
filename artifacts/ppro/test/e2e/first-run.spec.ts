import { test, expect } from "@playwright/test";

// Each Playwright test gets a fresh browser context, so IndexedDB is empty and
// the app starts in first-run setup.
test.describe("First-run setup and empty-canvas onboarding", () => {
  test("keeps the confirmation on screen and returns to the URL the clinician opened", async ({ page }) => {
    await page.goto("/settings");
    await page.getByLabel("Your name").fill("Dr. E2E First Run");
    await page.getByRole("button", { name: "Create profile" }).click();

    await expect(page.getByRole("heading", { name: /You.re set up, Dr\. E2E First Run/ })).toBeVisible();
    await expect(page.getByTestId("key-fingerprint")).not.toHaveText("Local key");
    await expect(page.getByText(/clearing this site.s data erases it/i)).toBeVisible();

    // The refreshed profile list must not dismiss the confirmation on its own.
    await page.waitForTimeout(800);
    await expect(page.getByRole("button", { name: "Open workspace" })).toBeVisible();

    await page.getByRole("button", { name: "Open workspace" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole("button", { name: "Create profile" })).toHaveCount(0);
  });

  test("empty pedigree shows the launchpad without a blocking dialog, and M adds the first person", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Your name").fill("Dr. E2E Launchpad");
    await page.getByRole("button", { name: "Create profile" }).click();
    await page.getByRole("button", { name: "Open workspace" }).click();

    const pedigreeId = await page.evaluate(async () => {
      const c = (
        window as unknown as {
          apiClient: {
            listProfiles: () => Promise<Array<{ id: string; public_key: string }>>;
            createPedigree: (i: { title: string; creator_key: string; canvas_data: string }) => Promise<{ id: number }>;
          };
        }
      ).apiClient;
      const [p] = await c.listProfiles();
      const ped = await c.createPedigree({
        title: "Launchpad E2E",
        creator_key: p?.public_key ?? "",
        canvas_data: JSON.stringify({ nodes: [], edges: [], annotations: [] }),
      });
      return ped.id;
    });

    await page.goto(`/pedigrees/${pedigreeId}`);
    const launchpad = page.getByRole("region", { name: "Start this pedigree" });
    await expect(launchpad).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.locator("svg[data-pedigree-canvas]").click({ position: { x: 20, y: 20 } });
    await page.keyboard.press("m");
    await expect(launchpad).toHaveCount(0);
    await expect(page.locator('[id^="node-shape-"]')).toHaveCount(1);
  });
});

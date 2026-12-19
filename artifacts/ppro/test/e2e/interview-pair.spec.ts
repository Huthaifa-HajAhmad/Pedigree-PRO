import { test, expect, type Page } from "@playwright/test";
import { seedFamilyB } from "./fixtures/family-b";

async function openFamilyB(page: Page) {
  const id = await seedFamilyB(page);
  await page.goto(`/pedigrees/${id}`);
  await expect(page.locator("#node-shape-III4")).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("button-family-interview").click();
  await expect(page.getByTestId("interview-flight-deck")).toBeVisible();
}

test("Studio: shift-select two cousins, read their bilingual relationship, link them, then undo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFamilyB(page);

  await page.locator("#node-shape-III4").click();
  await page.locator("#node-shape-III5").click({ modifiers: ["Shift"] });

  const deck = page.getByTestId("interview-pair-deck");
  await expect(deck).toBeVisible();
  const relation = deck.getByTestId("pair-relation");
  await expect(relation).toContainText("first cousin");
  await expect(relation.getByText("بنت العم")).toBeVisible();
  await expect(relation.getByText("ابن العم")).toBeVisible();
  await expect(relation).toContainText("F = 1/16");

  await page.getByRole("button", { name: "Link as consanguineous couple" }).click();
  await expect(page.getByTestId("button-interview-undo-toast")).toContainText("Linked as consanguineous couple");
  await expect(deck.getByText("Already partners")).toBeVisible();

  await page.getByTestId("button-interview-undo-toast").click();
  await expect(page.getByRole("button", { name: "Link as consanguineous couple" })).toBeVisible();

  // The Relations tab opens straight on the pair.
  await page.getByTestId("button-pair-paths").click();
  await expect(page.getByTestId("connection-path").first()).toBeVisible();
});

test("Studio: pair actions for a couple (status, shared child) and for siblings (twins)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFamilyB(page);
  const people = page.locator('g[role="img"]');

  await page.locator("#node-shape-II5").click();
  await page.locator("#node-shape-II6").click({ modifiers: ["Shift"] });
  await page.getByTestId("union-status-divorced").click();
  await expect(page.getByTestId("union-status-divorced")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("button-interview-undo-toast")).toContainText("Marked as divorced");

  const before = await people.count();
  await page.getByTestId("pair-add-child-female").click();
  await expect(people).toHaveCount(before + 1);
  await expect(page.getByTestId("button-interview-undo-toast")).toContainText("Added their daughter");

  await page.locator("#node-shape-III2").click();
  await page.locator("#node-shape-III3").click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("button-link-couple")).toHaveCount(0);
  await page.getByTestId("pair-twins-m").click();
  await expect(page.getByTestId("pair-twins-m")).toHaveAttribute("aria-pressed", "true");
});

test("Studio on a tablet: a long press adds a second person to the selection", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await context.newPage();
  await openFamilyB(page);

  await page.locator("#node-shape-III4").tap();
  const box = (await page.locator("#node-shape-III5").boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForTimeout(700);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  await expect(page.getByTestId("interview-pair-deck")).toBeVisible();
  await expect(page.getByTestId("pair-relation")).toContainText("first cousin");
  await context.close();
});

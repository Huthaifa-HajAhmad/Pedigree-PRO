import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { familyB, seedFamilyB } from "./fixtures/family-b";

test("Clinical Report PDF embeds Cairo for its Arabic and English text", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const canvas = familyB();
  canvas.nodes = canvas.nodes.map((n) =>
    n.id === "III4" ? { ...n, affected: true, label: "علي", notes: "سكري منذ الطفولة" } : n,
  );
  const id = await seedFamilyB(page, canvas);
  await page.goto(`/pedigrees/${id}`);
  await expect(page.locator("#node-shape-III4")).toBeVisible({ timeout: 10_000 });

  await page
    .getByRole("button", { name: /^Export/ })
    .first()
    .click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Clinical Report PDF/ }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const pdf = readFileSync(path!).toString("latin1");

  expect(pdf.startsWith("%PDF")).toBe(true);
  expect(pdf).toMatch(/\/BaseFont \/\S*Cairo/);
});

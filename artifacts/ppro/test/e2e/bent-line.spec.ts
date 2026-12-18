import { test, expect, type Page } from "@playwright/test";

const person = (id: string, type: string, x: number, gen: number) => ({
  id,
  type,
  x,
  y: gen * 120,
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
  genotype: "",
});
const family = (a: string, b: string, child: string) => [
  { id: `${a}-${b}`, type: "couple", sourceId: a, targetId: b },
  { id: `${a}>${child}`, type: "parent-child", sourceId: a, targetId: child },
  { id: `${b}>${child}`, type: "parent-child", sourceId: b, targetId: child },
];

/** A mother with a son by each of two husbands. The wife of the first son blocks the second son. */
const CANVAS = {
  nodes: [
    person("F1", "male", 300, 1),
    person("M", "female", 500, 1),
    person("F2", "male", 600, 1),
    person("S1", "male", 400, 2),
    person("W1", "female", 500, 2),
    person("S2", "male", 600, 2),
    person("G1", "male", 450, 3),
  ],
  edges: [...family("F1", "M", "S1"), ...family("F2", "M", "S2"), ...family("S1", "W1", "G1")],
};

async function openChart(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const id = await page.evaluate(async (canvas) => {
    const client = (window as any).apiClient;
    for (let attempt = 0; attempt < 20; attempt++) {
      try {
        const profile =
          (await client.listProfiles())[0] ??
          (await client.createProfile({ display_name: "Dr. Test User", role_label: "Clinical Geneticist" }));
        await client.switchProfile(profile.id);
        const pedigree = await client.createPedigree({
          title: "Bent line",
          creator_key: profile.public_key || "",
          canvas_data: JSON.stringify(canvas),
        });
        return pedigree.id;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    throw new Error("Could not create the test pedigree");
  }, CANVAS);
  await page.goto(`/pedigrees/${id}`);
  await expect(page.getByTestId("bent-line")).toHaveCount(1);
}

/** A point on the vertical part of the line just above the child, away from other people. */
async function bentLinePoint(page: Page) {
  return page.getByTestId("bent-line").evaluate((el) => {
    const path = el as unknown as SVGPathElement;
    const at = path.getPointAtLength(path.getTotalLength() - 8).matrixTransform(path.getScreenCTM()!);
    return { x: at.x, y: at.y };
  });
}

async function clickBentLine(page: Page) {
  const point = await bentLinePoint(page);
  await page.mouse.click(point.x, point.y);
}

test.describe("Bent lines", () => {
  for (const name of [/other side of/, /Make room/, /Tidy the whole chart/]) {
    test(`one click offers "${name.source}", which straightens the line and can be undone`, async ({ page }) => {
      await openChart(page);
      await clickBentLine(page);
      await page.getByTestId("bent-line-popover").getByRole("button", { name }).click();
      await expect(page.getByTestId("bent-line")).toHaveCount(0);
      await expect(page.getByTestId("bent-line-popover")).toHaveCount(0);
      await page.keyboard.press("Control+z");
      await expect(page.getByTestId("bent-line")).toHaveCount(1);
    });
  }

  test("opens from the keyboard, and a double-click still opens the line settings", async ({ page }) => {
    await openChart(page);
    await page.getByTestId("bent-line").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("bent-line-popover")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("bent-line-popover")).toHaveCount(0);

    const point = await bentLinePoint(page);
    await page.mouse.dblclick(point.x, point.y);
    await expect(page.getByTestId("quick-settings-sibship")).toBeVisible();
    await expect(page.getByTestId("bent-line-popover")).toHaveCount(0);
  });

  test("closes when the chart changes while it is open", async ({ page }) => {
    await openChart(page);
    await clickBentLine(page);
    await page.getByRole("button", { name: /Tidy the whole chart/ }).click();
    await page.keyboard.press("Control+z");
    await clickBentLine(page);
    await expect(page.getByTestId("bent-line-popover")).toBeVisible();
    await page.getByTitle(/redo/i).first().dispatchEvent("click");
    await expect(page.getByTestId("bent-line-popover")).toHaveCount(0);
  });

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });
    test("one tap opens the fixes", async ({ page }) => {
      await openChart(page);
      const point = await bentLinePoint(page);
      await page.touchscreen.tap(point.x, point.y);
      await expect(page.getByTestId("bent-line-popover")).toBeVisible();
    });
  });
});

import { test, expect, type Page } from "@playwright/test";

const G = 96.8;
const ROW = 120;

type Node = { id: string; type: string; x: number; y: number };

/** "Family B": III4 and III5 are paternal first cousins (fathers II5 and II7 are brothers). */
function familyB() {
  const p = (id: string, type: string, slot: number, gen: number): Node => ({
    id,
    type,
    x: 120 + slot * G,
    y: ROW * (gen + 1),
  });
  const nodes = [
    p("I1", "male", 1, 0),
    p("I2", "female", 2, 0),
    p("I3", "male", 7, 0),
    p("I4", "female", 8, 0),
    p("II1", "female", 0, 1),
    p("II2", "female", 1, 1),
    p("II3", "male", 2, 1),
    p("II4", "female", 5, 1),
    p("II5", "male", 6, 1),
    p("II6", "female", 7, 1),
    p("II7", "male", 8, 1),
    p("II8", "female", 9, 1),
    p("III1", "unknown", 3, 2),
    p("III2", "female", 4, 2),
    p("III3", "female", 5, 2),
    p("III4", "male", 6.5, 2),
    p("III5", "female", 8.5, 2),
  ].map((n) => ({
    ...n,
    affected: false,
    carrier: false,
    deceased: false,
    proband: n.id === "III1",
    label: "",
    age: "",
    isPlaceholder: false,
  }));
  const edges: Array<{ id: string; type: string; sourceId: string; targetId: string }> = [];
  const couple = (a: string, b: string) => edges.push({ id: `c_${a}_${b}`, type: "couple", sourceId: a, targetId: b });
  const kids = (f: string, m: string, ...cs: string[]) =>
    cs.forEach((c) => {
      edges.push({ id: `pc_${f}_${c}`, type: "parent-child", sourceId: f, targetId: c });
      edges.push({ id: `pc_${m}_${c}`, type: "parent-child", sourceId: m, targetId: c });
    });
  couple("I1", "I2");
  kids("I1", "I2", "II1", "II2", "II3");
  couple("I3", "I4");
  kids("I3", "I4", "II4", "II5", "II7");
  couple("II3", "II4");
  kids("II3", "II4", "III1", "III2", "III3");
  couple("II5", "II6");
  kids("II5", "II6", "III4");
  couple("II7", "II8");
  kids("II7", "II8", "III5");
  return { nodes, edges, annotations: [] };
}

async function openFamilyB(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const id = await page.evaluate(async (canvas) => {
    const c = (
      window as unknown as {
        apiClient: {
          listProfiles: () => Promise<Array<{ id: string; public_key: string }>>;
          createProfile: (i: {
            display_name: string;
            role_label: string;
          }) => Promise<{ id: string; public_key: string }>;
          switchProfile: (id: string) => Promise<unknown>;
          createPedigree: (i: { title: string; creator_key: string; canvas_data: string }) => Promise<{ id: number }>;
        };
      }
    ).apiClient;
    for (let attempt = 0; attempt < 25; attempt++) {
      try {
        const profiles = await c.listProfiles();
        const me =
          profiles[0] ?? (await c.createProfile({ display_name: "Dr. E2E", role_label: "Clinical Geneticist" }));
        await c.switchProfile(me.id);
        const ped = await c.createPedigree({
          title: "Family B E2E",
          creator_key: me.public_key,
          canvas_data: JSON.stringify(canvas),
        });
        return ped.id;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw new Error("backend not ready");
  }, familyB());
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

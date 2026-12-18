import type { Page } from "@playwright/test";

const G = 96.8;
const ROW = 120;

type Node = { id: string; type: string; x: number; y: number };

/** "Family B": III4 and III5 are paternal first cousins (fathers II5 and II7 are brothers). */
export function familyB() {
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

export async function seedFamilyB(page: Page, canvas = familyB()): Promise<number> {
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
  }, canvas);
  return id;
}

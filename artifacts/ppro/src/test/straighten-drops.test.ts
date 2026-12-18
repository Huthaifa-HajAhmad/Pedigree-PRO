import { describe, expect, it } from "vitest";
import { autoDetectInvertedCouples } from "@/features/pedigree-editor/context/reducer";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter } from "@/lib/layout-engine";
import type { EdgeSubset, LayoutNode } from "@/lib/layout-shared";

const GAP = 100;
const GRID = 120;

type Union = [string, string, string[], EdgeSubset["type"]?];

function buildEdges(unions: Union[]): EdgeSubset[] {
  return unions.flatMap(([a, b, children, type = "couple"]) => [
    { id: `${a}-${b}`, type, sourceId: a, targetId: b },
    ...children.flatMap((c) =>
      [a, b].map((p) => ({ id: `${p}>${c}`, type: "parent-child" as const, sourceId: p, targetId: c })),
    ),
  ]);
}

/**
 * A woman (V2) has one son with each of two husbands. The first son (VI1) is married, and his wife
 * (VI2) is usually drawn on his right, where the second son (VI3) must stand.
 */
const UNIONS: Union[] = [
  ["I1", "I2", ["II2", "II4"]],
  ["II1", "II2", ["III1"]],
  ["II3", "II4", ["III2"]],
  ["III1", "III2", ["IV2"], "consanguinity"],
  ["III3", "III4", ["IV3", "IV4", "IV7"]],
  ["IV1", "IV2", ["V1"]],
  ["IV3", "IV2", ["V3"]],
  ["IV4", "IV5", ["V4"]],
  ["IV6", "IV7", ["V5"]],
  ["V1", "V2", ["VI1"]],
  ["V3", "V2", ["VI3"]],
  ["V4", "V5", ["VI4"], "consanguinity"],
  ["VI1", "VI2", ["VII1"]],
];
const EDGES = buildEdges(UNIONS);

const ROWS: Array<Array<[string, LayoutNode["type"], number]>> = [
  [
    ["I1", "male", 503],
    ["I2", "female", 841],
  ],
  [
    ["II1", "male", 359],
    ["II2", "female", 455],
    ["II3", "male", 792],
    ["II4", "female", 889],
  ],
  [
    ["III1", "male", 407],
    ["III2", "female", 841],
    ["III3", "male", 1039],
    ["III4", "female", 1136],
  ],
  [
    ["IV1", "male", 262],
    ["IV2", "female", 624],
    ["IV3", "male", 904],
    ["IV4", "male", 1030],
    ["IV5", "female", 1127],
    ["IV6", "male", 1232],
    ["IV7", "female", 1328],
  ],
  [
    ["V1", "male", 443],
    ["V2", "female", 668],
    ["V3", "male", 764],
    ["V4", "male", 1079],
    ["V5", "female", 1280],
  ],
  [
    ["VI1", "male", 555.5],
    ["VI2", "female", 652],
    ["VI3", "male", 748],
    ["VI4", "unknown", 1179.5],
  ],
  [["VII1", "unknown", 603.5]],
];

// The positions were measured on screen, where one partner gap is 96.5px wide.
const chart = (): LayoutNode[] =>
  ROWS.flatMap((row, gen) => row.map(([id, type, x]) => ({ id, type, x: (x * GAP) / 96.5, y: (gen + 1) * GRID })));

const layout = (nodes: LayoutNode[], edges = EDGES, affected?: Set<string>, still?: Set<string>) =>
  resolveAndRecenter(nodes, edges, still, buildGenerations(nodes, edges), undefined, affected, GAP, GRID);

/** After every edit the app saves the partner order it sees on screen into the couple lines. */
const saveOrder = (nodes: LayoutNode[]): EdgeSubset[] =>
  autoDetectInvertedCouples(nodes as PedigreeNode[], EDGES as PedigreeEdge[]);

function offCentre(nodes: LayoutNode[], parents: string[], child: string): number {
  const x = (id: string) => nodes.find((n) => n.id === id)!.x;
  return Math.abs(x(child) - (x(parents[0]!) + x(parents[1]!)) / 2);
}

function expectStraight(nodes: LayoutNode[]) {
  expect(offCentre(nodes, ["V1", "V2"], "VI1")).toBeLessThan(1);
  expect(offCentre(nodes, ["V2", "V3"], "VI3")).toBeLessThan(1);
  expect(offCentre(nodes, ["VI1", "VI2"], "VII1")).toBeLessThan(1);
}

function expectNoOverlap(nodes: LayoutNode[]) {
  for (const a of nodes)
    for (const b of nodes)
      if (a.id < b.id && a.y === b.y) expect(Math.abs(a.x - b.x), `${a.id}/${b.id}`).toBeGreaterThanOrEqual(GAP - 0.2);
}

const xOf = (nodes: LayoutNode[], id: string) => nodes.find((n) => n.id === id)!.x;

describe("straight drop lines", () => {
  it("moves a married-in partner to the free side when they block a neighbour's drop line", () => {
    const result = layout(chart());
    expectStraight(result);
    expectNoOverlap(result);
    expect(xOf(result, "VI2")).toBeLessThan(xOf(result, "VI1"));
  });

  it("keeps the moved people still when the layout runs again", () => {
    const once = layout(chart());
    const twice = layout(once, saveOrder(once));
    for (const n of twice.filter(({ id }) => /^VI/.test(id)))
      expect(Math.abs(n.x - xOf(once, n.id)), n.id).toBeLessThan(2);
  });

  it("stays straight after an edit in another branch", () => {
    const once = layout(chart());
    expectStraight(layout(once, saveOrder(once), new Set(["IV6"])));
  });

  it("gives straight drop lines from the Layout button too", () => {
    const nodes = chart();
    const result = computeAutoLayout(nodes, EDGES, true, { nodeGap: GAP, genGrid: GRID, enableCache: false });
    expectStraight(result);
    expectNoOverlap(result);
  });

  it("works on a saved chart, where every couple already has an order", () => {
    expectStraight(layout(chart(), saveOrder(chart())));
  });

  it("leaves a couple alone while the user is swapping them", () => {
    const result = layout(chart(), saveOrder(chart()), undefined, new Set(["VI1", "VI2"]));
    expect(xOf(result, "VI1")).toBeLessThan(xOf(result, "VI2"));
  });

  it("does not move a pinned partner", () => {
    const nodes = chart().map((n) => (n.id === "VI2" ? { ...n, pinned: true } : n));
    const result = layout(nodes);
    expect(xOf(result, "VI2")).toBe(xOf(nodes, "VI2"));
  });

  it("keeps the usual order, man on the left, when nothing is blocked", () => {
    const edges = EDGES.filter((e) => ![e.sourceId, e.targetId].includes("VI3"));
    const result = layout(
      chart().filter((n) => n.id !== "VI3"),
      edges,
    );
    expect(xOf(result, "VI1")).toBeLessThan(xOf(result, "VI2"));
  });

  it("keeps every pinned person still, also when the layout only looks at one branch", () => {
    const pinned = ["I1", "III2", "IV5", "VI3"];
    const nodes = chart().map((n) => ({ ...n, pinned: pinned.includes(n.id) }));
    for (const affected of [undefined, new Set(["VI1"])]) {
      const result = layout(nodes, saveOrder(nodes), affected);
      for (const id of pinned) expect(xOf(result, id), id).toBe(xOf(nodes, id));
    }
  });
});

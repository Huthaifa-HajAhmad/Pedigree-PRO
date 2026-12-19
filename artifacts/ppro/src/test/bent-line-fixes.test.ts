import { describe, expect, it } from "vitest";
import { findBentLineFixes, type BentLineFix } from "@/lib/bent-line-fixes";
import type { EdgeSubset, LayoutNode } from "@/lib/layout-shared";
import { straightenDrops } from "@/lib/straighten-drops";

const SPACING = { nodeGap: 100, genGrid: 120, twinGapMono: 25, twinGapDizygotic: 35 };

const person = (id: string, type: LayoutNode["type"], x: number, gen: number, pinned = false): LayoutNode => ({
  id,
  type,
  x,
  y: gen * 120,
  pinned,
});
const family = (a: string, b: string, ...children: string[]): EdgeSubset[] => [
  { id: `${a}-${b}`, type: "couple", sourceId: a, targetId: b },
  ...children.flatMap((c) =>
    [a, b].map((p) => ({ id: `${p}>${c}`, type: "parent-child" as const, sourceId: p, targetId: c })),
  ),
];
const apply = (nodes: LayoutNode[], fix: BentLineFix) =>
  nodes.map((n) => ({ ...n, x: fix.positions.get(n.id) ?? n.x }));
const xOf = (nodes: LayoutNode[], id: string) => nodes.find((n) => n.id === id)!.x;
const middle = (nodes: LayoutNode[], a: string, b: string) => (xOf(nodes, a) + xOf(nodes, b)) / 2;
const kinds = (fixes: BentLineFix[]) => fixes.map((f) => f.kind);

/** One mother with a son by each of two husbands. The sons' families compete for the same space. */
const EDGES = [...family("F1", "M", "S1"), ...family("F2", "M", "S2"), ...family("S1", "W1", "G1")];
const crowded = (): LayoutNode[] => [
  person("F1", "male", 300, 1),
  person("M", "female", 500, 1),
  person("F2", "male", 600, 1),
  person("S1", "male", 400, 2),
  person("W1", "female", 500, 2),
  person("S2", "male", 600, 2),
  person("G1", "male", 450, 3),
];

describe("findBentLineFixes", () => {
  it("offers to move a dragged child back when there is room", () => {
    const nodes = [person("F", "male", 300, 1), person("M", "female", 400, 1), person("C", "male", 600, 2)];
    const fixes = findBentLineFixes(nodes, family("F", "M", "C"), ["F", "M"], SPACING);
    expect(fixes[0]!.kind).toBe("shift");
    expect([...fixes[0]!.positions]).toEqual([["C", 350]]);
    expect(kinds(fixes)).not.toContain("widen");
  });

  it("offers to change a partner's side, and names both people", () => {
    const fixes = findBentLineFixes(crowded(), EDGES, ["M", "F2"], SPACING);
    const flip = fixes.find((f) => f.kind === "flip")!;
    expect(flip.flipped).toEqual([{ partnerId: "W1", spouseId: "S1" }]);
    expect(xOf(apply(crowded(), flip), "S2")).toBeCloseTo(550);
  });

  it("offers to make room without changing anyone's order or spacing", () => {
    const widen = findBentLineFixes(crowded(), EDGES, ["M", "F2"], SPACING).find((f) => f.kind === "widen")!;
    const after = apply(crowded(), widen);
    expect(Math.abs(xOf(after, "S2") - middle(after, "M", "F2"))).toBeLessThan(1);
    expect(Math.abs(xOf(after, "S1") - middle(after, "F1", "M"))).toBeLessThan(1);
    expect(Math.abs(xOf(after, "G1") - middle(after, "S1", "W1"))).toBeLessThan(1);
    for (const row of [
      ["F1", "M", "F2"],
      ["S1", "W1", "S2"],
    ])
      for (let i = 1; i < row.length; i++)
        expect(xOf(after, row[i]!) - xOf(after, row[i - 1]!)).toBeGreaterThan(SPACING.nodeGap - 0.2);
  });

  it("never moves a pinned person", () => {
    const nodes = crowded().map((n) => ({ ...n, pinned: n.id === "W1" }));
    const fixes = findBentLineFixes(nodes, EDGES, ["M", "F2"], SPACING);
    expect(kinds(fixes)).toContain("widen");
    for (const fix of fixes) expect(fix.positions.has("W1"), fix.kind).toBe(false);
  });

  it("offers nothing when everyone is pinned", () => {
    const nodes = crowded().map((n) => ({ ...n, pinned: true }));
    expect(findBentLineFixes(nodes, EDGES, ["M", "F2"], SPACING)).toEqual([]);
  });

  it("offers nothing for a straight line", () => {
    expect(findBentLineFixes(crowded(), EDGES, ["F1", "M"], SPACING)).toEqual([]);
  });

  it("does not call a line to twins bent when it reaches the middle between them", () => {
    const nodes = [
      person("F", "male", 300, 1),
      person("M", "female", 400, 1),
      person("T1", "male", 337, 2),
      person("T2", "male", 363, 2),
    ];
    const edges = family("F", "M", "T1", "T2").map((e) =>
      e.type === "parent-child" ? { ...e, twinGroup: "t", twinType: "m" as const } : e,
    );
    expect(findBentLineFixes(nodes, edges, ["F", "M"], SPACING)).toEqual([]);
  });

  it("never moves a child past a partner whose own parents are on the chart", () => {
    const nodes = [
      person("P1", "male", 550, 1),
      person("P2", "female", 650, 1),
      person("P3", "male", 350, 1),
      person("P4", "female", 450, 1),
      person("A", "male", 300, 2),
      person("B", "female", 400, 2),
    ];
    const edges = [
      ...family("P1", "P2", "A"),
      ...family("P3", "P4", "B"),
      { id: "A-B", type: "couple" as const, sourceId: "A", targetId: "B" },
    ];
    const local = findBentLineFixes(nodes, edges, ["P1", "P2"], SPACING).filter((f) => f.kind !== "tidy");
    for (const fix of local) {
      const after = apply(nodes, fix);
      expect(xOf(after, "A"), fix.kind).toBeLessThan(xOf(after, "B"));
    }
  });

  it("does not put anyone on top of an unlinked person in the same row", () => {
    const nodes = [
      person("F", "male", 300, 1),
      person("M", "female", 400, 1),
      person("C", "male", 500, 2),
      person("U", "unknown", 350, 2),
    ];
    for (const fix of findBentLineFixes(nodes, family("F", "M", "C"), ["F", "M"], SPACING)) {
      const after = apply(nodes, fix);
      expect(Math.abs(xOf(after, "C") - xOf(after, "U")), fix.kind).toBeGreaterThan(SPACING.nodeGap - 0.2);
    }
  });

  it("offers nothing when a position is damaged", () => {
    const nodes = [...crowded(), person("X", "male", NaN, 2)];
    expect(findBentLineFixes(nodes, EDGES, ["M", "F2"], SPACING)).toEqual([]);
  });
});

describe("straightenDrops", () => {
  const straighten = (nodes: LayoutNode[], edges: EdgeSubset[]) =>
    straightenDrops(nodes, edges, { nodeGap: SPACING.nodeGap, genGrid: SPACING.genGrid });

  it("does not bend one line to straighten another", () => {
    const nodes = [
      person("P1", "male", 550, 1),
      person("P2", "female", 650, 1),
      person("P3", "male", 450, 1),
      person("P4", "female", 550, 1),
      person("A", "male", 400, 2),
      person("B", "female", 500, 2),
      person("C", "male", 450, 3, true),
    ];
    const edges = [...family("P1", "P2", "A"), ...family("P3", "P4", "B"), ...family("A", "B", "C")];
    expect(straighten(nodes, edges).map((n) => n.x)).toEqual(nodes.map((n) => n.x));
  });

  it("leaves a chart with a damaged position as it is", () => {
    const nodes = [...crowded(), person("X", "male", NaN, 2)];
    expect(straighten(nodes, EDGES)).toEqual(nodes);
  });
});

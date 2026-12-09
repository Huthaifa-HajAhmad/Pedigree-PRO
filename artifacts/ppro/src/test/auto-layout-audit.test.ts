import { beforeEach, describe, expect, it } from "vitest";
import { computeAutoLayout } from "../lib/auto-layout";
import { clearLayoutCache } from "../lib/layout-cache";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";

const nodes: LayoutNode[] = [
  { id: "a", x: 0, y: 0, type: "male" },
  { id: "b", x: 0, y: 0, type: "female" },
  { id: "c", x: 0, y: 0, type: "male" },
];
const edges: EdgeSubset[] = [{ id: "ab", sourceId: "a", targetId: "b", type: "couple", inverted: false }];

describe("arrange cache dependencies", () => {
  beforeEach(() => clearLayoutCache());
  it.each([
    ["center", { canvasCenterX: 1100 }],
    ["horizontal spacing", { hSpacing: 220 }],
    ["couple spacing", { coupleSpacing: 180 }],
    ["group spacing", { groupGap: 260 }],
  ])("matches a fresh arrange after changing %s", (_name, config) => {
    const expected = computeAutoLayout(nodes, edges, false, { ...config, enableCache: false });
    computeAutoLayout(nodes, edges, false);
    expect(computeAutoLayout(nodes, edges, false, config)).toEqual(expected);
  });
  it("matches a fresh arrange after changing the canvas width", () => {
    const expected = computeAutoLayout(nodes, edges, false, { enableCache: false }, 2400);
    computeAutoLayout(nodes, edges, false, undefined, 1400);
    expect(computeAutoLayout(nodes, edges, false, undefined, 2400)).toEqual(expected);
  });
  it("matches a fresh arrange after changing a couple's inversion", () => {
    const inverted = edges.map(edge => ({ ...edge, inverted: true }));
    const expected = computeAutoLayout(nodes, inverted, false, { enableCache: false });
    computeAutoLayout(nodes, edges, false);
    expect(computeAutoLayout(nodes, inverted, false)).toEqual(expected);
  });
  it("matches a fresh arrange after moving a pinned anchor", () => {
    const first = nodes.map(node => node.id === "a" ? { ...node, pinned: true, x: 300, y: 120 } : node);
    const moved = first.map(node => node.id === "a" ? { ...node, x: 900 } : node);
    const expected = computeAutoLayout(moved, edges, true, { enableCache: false });
    computeAutoLayout(first, edges, true);
    expect(computeAutoLayout(moved, edges, true)).toEqual(expected);
  });
});

it("keeps twins together between their spouses when arranging a family", () => {
  const people: LayoutNode[] = [
    { id: "p1", type: "male", x: 100, y: 100 }, { id: "p2", type: "female", x: 200, y: 100 },
    { id: "t1", type: "male", x: 100, y: 220 }, { id: "s1", type: "female", x: 200, y: 220 },
    { id: "s2", type: "male", x: 300, y: 220 }, { id: "t2", type: "female", x: 400, y: 220 },
  ];
  const links: EdgeSubset[] = [
    { id: "p", sourceId: "p1", targetId: "p2", type: "couple" },
    ...["t1", "t2"].flatMap(child => ["p1", "p2"].map(parent => ({ id: parent + child, sourceId: parent, targetId: child, type: "parent-child" as const, twinGroup: "twins", twinType: "d" as const }))),
    { id: "t1s", sourceId: "t1", targetId: "s1", type: "couple", inverted: true },
    { id: "t2s", sourceId: "t2", targetId: "s2", type: "couple", inverted: true },
  ];
  const result = computeAutoLayout(people, links, false, { enableCache: false });
  const byX = result.filter(n => ["t1", "t2", "s1", "s2"].includes(n.id)).sort((a,b) => a.x-b.x).map(n => n.id);
  expect([byX, [...byX].reverse()]).toContainEqual(["s1", "t1", "t2", "s2"]);
});

it("honors custom couple spacing during arrange", () => {
  const couple = nodes.slice(0, 2);
  const result = computeAutoLayout(couple, edges, false, { enableCache: false, coupleSpacing: 180 });
  expect(Math.abs(result[0]!.x - result[1]!.x)).toBeCloseTo(180);
});

it("ignores pin flags when arrange is asked not to respect pins", () => {
  const pinned = nodes.map(node => node.id === "a" ? { ...node, pinned: true, x: 350, y: 500 } : node);
  const unpinned = pinned.map(node => ({ ...node, pinned: false }));
  const expected = computeAutoLayout(unpinned, edges, false, { enableCache: false });
  const result = computeAutoLayout(pinned, edges, false, { enableCache: false });
  expect(result.map(node => [node.x, node.y])).toEqual(expected.map(node => [node.x, node.y]));
});

it("reports a pinned conflict from a checked full arrange", async () => {
  const layout = await import("../lib/auto-layout");
  const checked = layout.computeAutoLayoutChecked;
  const pinned = [
    { id: "a", x: 200, y: 120, type: "male" as const, pinned: true },
    { id: "b", x: 200, y: 120, type: "female" as const, pinned: true },
  ];
  expect(checked(pinned, [], true, { enableCache: false })).toMatchObject({ ok: false, reason: "pinned_conflict" });
});

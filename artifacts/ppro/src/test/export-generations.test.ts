import { expect, it } from "vitest";
import { computeGenerations } from "../lib/exporters/utils";

const person = (id: string) => ({ id, type: "unknown" as const, affected: false, carrier: false,
  deceased: false, proband: false, label: id, age: "", x: 0, y: 0 });
const parent = (sourceId: string, targetId: string) => ({
  id: sourceId + targetId, type: "parent-child" as const, sourceId, targetId,
});

it("rejects circular ancestry before printing generation labels", () => {
  expect(() => computeGenerations(["a", "b"].map(person), [parent("a", "b"), parent("b", "a")]))
    .toThrow(/circular ancestry/i);
});

it("numbers a child from its deepest parent regardless of edge order", () => {
  const result = computeGenerations(["c", "b", "a"].map(person),
    [parent("a", "c"), parent("b", "c"), parent("a", "b")]);
  expect(Object.fromEntries(result)).toEqual({ a: 1, b: 2, c: 3 });
});

it("rejects a cycle reachable from a founder", () => {
  expect(() => computeGenerations(["a", "b", "c"].map(person),
    [parent("a", "b"), parent("b", "c"), parent("c", "b")])).toThrow(/circular ancestry/i);
});

it("skips a parent relationship that points at a missing person instead of aborting", () => {
  const result = computeGenerations(["a", "b"].map(person),
    [parent("a", "b"), parent("a", "gone"), parent("gone", "b")]);
  expect(Object.fromEntries(result)).toEqual({ a: 1, b: 2 });
});

import { expect, it } from "vitest";
import * as kinship from "@/lib/kinship";

it("calculates X kinship using the mother's X for sons and both parents for daughters", () => {
  expect(kinship).toHaveProperty("xLinkedKinship");
  const calc = (kinship as unknown as { xLinkedKinship: (nodes: { id: string; type: string }[], edges: { type: string; sourceId: string; targetId: string }[]) => Map<string, Map<string, number>> | null }).xLinkedKinship;
  const nodes = [{ id: "m", type: "female" }, { id: "f", type: "male" }, { id: "s", type: "male" }, { id: "d", type: "female" }];
  const edges = ["s", "d"].flatMap(id => ["m", "f"].map(parent => ({ type: "parent-child", sourceId: parent, targetId: id })));
  const table = calc(nodes, edges)!;
  expect(table.get("f")?.get("s")).toBe(0);
  expect(table.get("m")?.get("s")).toBe(0.5);
  expect(table.get("f")?.get("d")).toBe(0.5);
  expect(table.get("m")?.get("d")).toBe(0.25);
  expect(table.get("s")?.get("s")).toBe(1);
  expect(calc([{ id: "u", type: "unknown" }], [])).toBeNull();
});

it("distinguishes maternal and paternal half-siblings for X transmission", () => {
  const nodes = [{ id: "m", type: "female" }, { id: "f", type: "male" }, { id: "son", type: "male" }, { id: "maternal", type: "female" }, { id: "paternal", type: "female" }];
  const edges = [{ type: "parent-child", sourceId: "m", targetId: "son" }, { type: "parent-child", sourceId: "m", targetId: "maternal" }, { type: "parent-child", sourceId: "f", targetId: "son" }, { type: "parent-child", sourceId: "f", targetId: "paternal" }];
  const table = kinship.xLinkedKinship(nodes, edges)!;
  expect(table.get("son")?.get("maternal")).toBe(0.25);
  expect(table.get("son")?.get("paternal")).toBe(0);
});

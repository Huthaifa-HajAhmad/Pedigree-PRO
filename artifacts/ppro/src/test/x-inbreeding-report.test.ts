import { expect, it } from "vitest";
import * as inbreeding from "@/lib/inbreeding";

it("describes X-linked inbreeding as unavailable when sex is unknown", () => {
  expect(inbreeding).toHaveProperty("describeXInbreeding");
  const describe = (inbreeding as unknown as { describeXInbreeding: (nodes: {id: string; type: string}[], edges: {type: string; sourceId: string; targetId: string}[], id: string) => string }).describeXInbreeding;
  expect(describe([{ id: "i", type: "unknown" }], [], "i")).toMatch(/unavailable/i);
  expect(describe([{ id: "i", type: "female" }], [], "i")).toMatch(/0\.00%/);
  expect(describe([{ id: "i", type: "male" }], [], "i")).toMatch(/one X/i);
});

const person = (id: string, type: string, label = id) => ({ id, type, label });
const parentOf = (sourceId: string, targetId: string) => ({ type: "parent-child", sourceId, targetId });
const siblingParentsFamily = [
  person("gm", "female", "Grandmother"), person("gf", "male", "Grandfather"),
  person("m", "female", "Mother"), person("f", "male", "Father"), person("d", "female", "Daughter"),
];
const siblingParentsEdges = [parentOf("gm", "m"), parentOf("gf", "m"), parentOf("gm", "f"), parentOf("gf", "f"), parentOf("m", "d"), parentOf("f", "d")];

it("ignores an unknown-sex person who is not an ancestor of the focus person", () => {
  const extras = [person("loss", "sab", "Miscarriage"), person("preg", "pregnancy", "Pregnancy")];
  const nodes = [...siblingParentsFamily, ...extras];
  const edges = [...siblingParentsEdges, parentOf("d", "preg")];
  expect(inbreeding.describeXInbreeding(nodes, edges, "d")).toBe(inbreeding.describeXInbreeding(siblingParentsFamily, siblingParentsEdges, "d"));
  expect(inbreeding.describeXInbreeding(nodes, edges, "d")).toBe("X-linked inbreeding: 25.00% (missing ancestors assumed unrelated).");
});

it("reports unavailable and names the ancestor when a parent has unknown sex", () => {
  const nodes = [person("m", "unknown", "Mother"), person("f", "male", "Father"), person("d", "female", "Daughter")];
  const edges = [parentOf("m", "d"), parentOf("f", "d")];
  const message = inbreeding.describeXInbreeding(nodes, edges, "d");
  expect(message).toMatch(/unavailable/i);
  expect(message).toMatch(/ancestor "Mother" has unknown sex/);
});

it("reports unavailable and names a grandparent of unknown sex on the ancestral path", () => {
  const nodes = siblingParentsFamily.map(n => n.id === "gm" ? person("gm", "unknown", "Grandmother") : n);
  expect(inbreeding.describeXInbreeding(nodes, siblingParentsEdges, "d")).toMatch(/ancestor "Grandmother" has unknown sex/);
});

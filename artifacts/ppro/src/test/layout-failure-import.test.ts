import { expect, it, vi } from "vitest";
import { parseFile } from "../lib/import-pedigree";

const layoutCalls = vi.hoisted(() => ({ args: [] as unknown[][] }));

vi.mock("../lib/auto-layout", async (original) => ({
  ...await original<typeof import("../lib/auto-layout")>(),
  computeAutoLayoutChecked: (...args: unknown[]) => {
    layoutCalls.args.push(args);
    return { ok: false, reason: "pinned_conflict", nodeIds: ["a"] };
  },
}));

const FAMILY_LINE = "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.";

it("keeps the positions from the file and warns when layout fails", () => {
  const result = parseFile(FAMILY_LINE, "family.csv");
  expect(result.canvasData.nodes.length).toBeGreaterThan(0);
  expect(result.warnings.join("\n")).toMatch(/could not arrange/i);
});

it("passes the couple spacing and document size to the arrange step", () => {
  layoutCalls.args.length = 0;
  const documentBounds = { maxX: 1000, maxY: 900 };
  parseFile(FAMILY_LINE, "family.csv", { coupleSpacing: 110, documentBounds });
  expect(layoutCalls.args[0]?.[3]).toEqual({ coupleSpacing: 110 });
  expect(layoutCalls.args[0]?.[5]).toBe(documentBounds);
});

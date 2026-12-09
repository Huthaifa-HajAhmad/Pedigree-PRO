import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFamilyOffsets } from "@/features/pedigree-editor/canvas/use-family-offsets";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getModuleCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

const parent: PedigreeNode = {
  id: "parent", type: "female", x: 180, y: 120, label: "Parent", age: "",
  affected: false, carrier: false, deceased: false, proband: false,
};
const child: PedigreeNode = { ...parent, id: "child", type: "male", x: 180, y: 210, label: "Child" };
const canvas: CanvasData = {
  nodes: [parent, child],
  edges: [{ id: "p-c", sourceId: "parent", targetId: "child", type: "parent-child" }],
  annotations: [{ id: "note", nodeId: "child", text: "Child note", position: "right", fontSize: 12, color: "black" }],
};
const autoLabels = new Map<string, string>();

describe("family offset maps are never changed after they are built", () => {
  it("returns a new map when the layout inputs change and leaves the earlier map as it was", () => {
    const base = getModuleCanvasConfig();
    const { result, rerender } = renderHook(
      ({ config }) => useFamilyOffsets(canvas, config, false, autoLabels),
      { initialProps: { config: { ...base, sibshipDropHeight: 30 } } },
    );
    const first = result.current;
    const firstEntries = [...first];
    expect(first.get("child")).toBeGreaterThan(0);

    rerender({ config: { ...base, sibshipDropHeight: 60 } });

    expect(result.current).not.toBe(first);
    expect(result.current.get("child")).not.toBe(first.get("child"));
    expect([...first]).toEqual(firstEntries);
  });

  it("returns the same map object when nothing that feeds it has changed", () => {
    const config = getModuleCanvasConfig();
    const { result, rerender } = renderHook(
      ({ c }) => useFamilyOffsets(c, config, false, autoLabels),
      { initialProps: { c: canvas } },
    );
    const first = result.current;
    rerender({ c: canvas });
    expect(result.current).toBe(first);
  });
});

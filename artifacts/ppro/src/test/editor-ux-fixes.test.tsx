import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computeFamilyRenderOffsets } from "@/features/pedigree-editor/canvas/SibshipGroup";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { BulkSelectionSection } from "@/features/pedigree-editor/panels/properties/BulkSelectionSection";
import { NodeAppearanceSection } from "@/features/pedigree-editor/panels/properties/NodeAppearanceSection";
import { resolveTargetGenerationY } from "@/lib/layout-shared";
import { computeAutoLabels, computeGenerationRailEntries } from "@/lib/pedigree-labels";

function mkNode(
  id: string,
  type: PedigreeNode["type"],
  x: number,
  y: number,
  extra: Partial<PedigreeNode> = {},
): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x,
    y,
    ...extra,
  };
}

describe("Pedigree Editor UX & Layout Regression Fixes", () => {
  it("displays computed pedigree names instead of raw internal IDs in BulkSelectionSection", () => {
    const fatherId = "n1797154001784_father";
    const motherId = "n1797154001784_mother";
    const childId = "n1797154001784_child";
    const nodes: PedigreeNode[] = [
      mkNode(fatherId, "male", 200, 130),
      mkNode(motherId, "female", 300, 130),
      mkNode(childId, "female", 250, 270),
    ];
    const edges: PedigreeEdge[] = [
      { id: "ec1", type: "couple", sourceId: fatherId, targetId: motherId },
      { id: "ep1", type: "parent-child", sourceId: fatherId, targetId: childId },
      { id: "ep2", type: "parent-child", sourceId: motherId, targetId: childId },
    ];

    render(
      <BulkSelectionSection
        selectedIds={new Set([fatherId, motherId])}
        canvasNodes={nodes}
        canvasEdges={edges}
        onUpdateSelectedNode={vi.fn()}
        onBulkUpdate={vi.fn()}
        onDeleteSelected={vi.fn()}
        onAlignSelected={vi.fn()}
        onDistributeSelected={vi.fn()}
        onRemoveEdges={vi.fn()}
        onUpdateEdgeType={vi.fn()}
      />,
    );

    expect(screen.getByText("I:1 — I:2")).toBeInTheDocument();
    expect(screen.queryByText(/n1797154001784_father/)).not.toBeInTheDocument();
    expect(screen.queryByText(/n1797154001784_mother/)).not.toBeInTheDocument();
  });

  it("prefers custom node labels when present in BulkSelectionSection", () => {
    const nodes: PedigreeNode[] = [
      mkNode("n_f", "male", 200, 130, { label: "Father" }),
      mkNode("n_m", "female", 300, 130, { label: "Mother" }),
    ];
    const edges: PedigreeEdge[] = [{ id: "ec1", type: "couple", sourceId: "n_f", targetId: "n_m" }];

    render(
      <BulkSelectionSection
        selectedIds={new Set(["n_f", "n_m"])}
        canvasNodes={nodes}
        canvasEdges={edges}
        onUpdateSelectedNode={vi.fn()}
        onBulkUpdate={vi.fn()}
        onDeleteSelected={vi.fn()}
        onAlignSelected={vi.fn()}
        onDistributeSelected={vi.fn()}
        onRemoveEdges={vi.fn()}
        onUpdateEdgeType={vi.fn()}
      />,
    );

    expect(screen.getByText("Father — Mother")).toBeInTheDocument();
  });

  it("cascades dynamic render offsets to grandchild III:1 when a grandparent couple is dragged downward", () => {
    const nodes: PedigreeNode[] = [
      mkNode("i1", "male", 200, 130),
      mkNode("i2", "female", 300, 130),
      // Grandparents I:3 & I:4 dragged down below generation II (y = 380)
      mkNode("i3", "male", 520, 380),
      mkNode("i4", "female", 620, 380),
      mkNode("ii1", "male", 250, 270),
      mkNode("ii2", "female", 350, 270),
      mkNode("ii3", "female", 460, 270),
      mkNode("ii4", "male", 570, 270),
      mkNode("iii1", "unknown", 300, 390),
    ];
    const edges: PedigreeEdge[] = [
      { id: "c1", type: "couple", sourceId: "i1", targetId: "i2" },
      { id: "p1", type: "parent-child", sourceId: "i1", targetId: "ii1" },
      { id: "p2", type: "parent-child", sourceId: "i2", targetId: "ii1" },
      { id: "c2", type: "couple", sourceId: "ii1", targetId: "ii2" },
      { id: "p3", type: "parent-child", sourceId: "ii1", targetId: "iii1" },
      { id: "p4", type: "parent-child", sourceId: "ii2", targetId: "iii1" },
      { id: "c3", type: "couple", sourceId: "i3", targetId: "i4" },
      { id: "p5", type: "parent-child", sourceId: "i3", targetId: "ii2" },
      { id: "p6", type: "parent-child", sourceId: "i4", targetId: "ii2" },
      { id: "p7", type: "parent-child", sourceId: "i3", targetId: "ii3" },
      { id: "p8", type: "parent-child", sourceId: "i4", targetId: "ii3" },
      { id: "p9", type: "parent-child", sourceId: "i3", targetId: "ii4" },
      { id: "p10", type: "parent-child", sourceId: "i4", targetId: "ii4" },
    ];

    const offsets = computeFamilyRenderOffsets(nodes, edges, [], 44, true);

    const ii1Off = offsets.get("ii1") ?? 0;
    const ii2Off = offsets.get("ii2") ?? 0;
    const iii1Off = offsets.get("iii1") ?? 0;

    expect(ii2Off).toBeGreaterThan(100);
    expect(ii1Off).toBeCloseTo(ii2Off, 2);
    expect(iii1Off).toBeGreaterThan(100);

    // Visual Y of III:1 must stay strictly below its parents II:1 and II:2
    const iiVisualY = 270 + ii2Off;
    const iiiVisualY = 390 + iii1Off;
    expect(iiiVisualY).toBeGreaterThan(iiVisualY + 80);

    // Generation rail and rendered auto-labels must track actual rendered Y rows monotonically
    const rail = computeGenerationRailEntries(nodes, edges, offsets);
    expect(rail).toHaveLength(1);
    const entries = rail[0]!.entries;
    expect(entries.map((e) => e.roman)).toEqual(["I", "II", "III", "IV"]);
    expect(entries[0]!.y).toBeCloseTo(130, 1);
    expect(entries[1]!.y).toBeCloseTo(380, 1);
    expect(entries[2]!.y).toBeCloseTo(iiVisualY, 1);
    expect(entries[3]!.y).toBeCloseTo(iiiVisualY, 1);

    const renderedLabels = computeAutoLabels(nodes, edges, offsets);
    expect(renderedLabels.get("i1")).toBe("I:1");
    expect(renderedLabels.get("i3")).toBe("II:1");
    expect(renderedLabels.get("ii1")).toBe("III:1");
    expect(renderedLabels.get("iii1")).toBe("IV:1");
  });

  it("aligns newly created parents for II:2 to existing generation I parents (I:1 and I:2)", () => {
    // Mirrors the nuclear template where Gen I is at y=130 and Gen II is at y=270 (140px gap vs 120px default)
    const nodes: PedigreeNode[] = [
      mkNode("i1", "male", 200, 130),
      mkNode("i2", "female", 300, 130),
      mkNode("ii1", "male", 250, 270),
      mkNode("ii2", "female", 350, 270),
      mkNode("iii1", "unknown", 300, 390),
    ];
    const edges: PedigreeEdge[] = [
      { id: "c1", type: "couple", sourceId: "i1", targetId: "i2" },
      { id: "p1", type: "parent-child", sourceId: "i1", targetId: "ii1" },
      { id: "p2", type: "parent-child", sourceId: "i2", targetId: "ii1" },
      { id: "c2", type: "couple", sourceId: "ii1", targetId: "ii2" },
      { id: "p3", type: "parent-child", sourceId: "ii1", targetId: "iii1" },
      { id: "p4", type: "parent-child", sourceId: "ii2", targetId: "iii1" },
    ];

    const ii2 = nodes.find((n) => n.id === "ii2")!;
    const resolvedParentY = resolveTargetGenerationY(nodes, edges, ii2, -1, 120);
    expect(resolvedParentY).toBe(130);

    // Fallback when no existing peers occupy the target generation
    const i1 = nodes.find((n) => n.id === "i1")!;
    expect(resolveTargetGenerationY(nodes, edges, i1, -1, 120)).toBe(10);
  });

  it("supports immediate color feedback, split-color swapping, and interactive quadrants in NodeAppearanceSection", () => {
    const onUpdate = vi.fn();
    const unaffectedNode = mkNode("n1", "female", 100, 100);

    const { rerender } = render(
      <NodeAppearanceSection singleSelected={unaffectedNode} onUpdateSelectedNode={onUpdate} />,
    );

    // Clicking a color swatch on an unaffected node immediately enables solid affected fill
    fireEvent.click(screen.getByTestId("swatch-2563eb"));
    expect(onUpdate).toHaveBeenCalledWith({ color: "#2563eb", affected: true, carrier: false });

    // Switch to split half shading and verify secondary color + swap
    onUpdate.mockClear();
    const splitNode = mkNode("n1", "female", 100, 100, {
      affected: true,
      shading: "left-half",
      color: "#2563eb",
      color2: "#c1f0c1",
    });
    rerender(<NodeAppearanceSection singleSelected={splitNode} onUpdateSelectedNode={onUpdate} />);

    fireEvent.click(screen.getByTestId("split-target-secondary"));
    fireEvent.click(screen.getByTestId("swatch-ffb3b3"));
    expect(onUpdate).toHaveBeenCalledWith({ color2: "#ffb3b3" });

    onUpdate.mockClear();
    fireEvent.click(screen.getByTestId("button-swap-split-colors"));
    expect(onUpdate).toHaveBeenCalledWith({ color: "#c1f0c1", color2: "#2563eb" });

    // Quadrant mode: clicking an unshaded quadrant focuses and shades it, then colors it
    onUpdate.mockClear();
    const quadNode = mkNode("n1", "female", 100, 100, {
      affected: true,
      shading: "q1",
      color: "#2563eb",
    });
    rerender(<NodeAppearanceSection singleSelected={quadNode} onUpdateSelectedNode={onUpdate} />);

    fireEvent.click(screen.getByTestId("quad-cell-q3"));
    expect(onUpdate).toHaveBeenCalledWith({ shading: "q1,q3", affected: true });

    onUpdate.mockClear();
    fireEvent.click(screen.getByTestId("swatch-e11d48"));
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ colorQ3: "#e11d48" }));
  });
});

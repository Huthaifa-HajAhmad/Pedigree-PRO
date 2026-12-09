import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { CanvasConfigOverrideProvider } from "@/features/pedigree-editor/context/CanvasConfigContext";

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

describe("family spacing in the rendered canvas", () => {
  it("moves the child when the family drop height changes", () => {
    const autoLabels = new Map<string, string>();
    const preview = (sibshipDropHeight: number) => (
      <CanvasConfigOverrideProvider localConfig={{ sibshipDropHeight }} onUpdateConfig={() => {}}>
        <ReadOnlyCanvas canvas={canvas} autoLabels={autoLabels} />
      </CanvasConfigOverrideProvider>
    );
    const { container, rerender } = render(preview(30));
    const shape = screen.getByRole("img", { name: "male: Child" });
    expect(shape).toHaveAttribute("transform", "translate(180, 230)");
    const annotation = screen.getByText("Child note");
    const annotationY = Number(annotation.getAttribute("y"));

    rerender(preview(60));

    expect(shape).toHaveAttribute("transform", "translate(180, 260)");
    expect(container.querySelector('path[d="M 180 142 L 180 238"]')).toBeInTheDocument();
    expect(Number(annotation.getAttribute("y")) - annotationY).toBe(30);
  });

  it("leaves room below a label on the person between two parents", () => {
    render(<ReadOnlyCanvas canvas={{
      ...canvas,
      nodes: [
        { ...parent, label: "" },
        { ...parent, id: "partner", type: "male", x: 380, label: "" },
        { ...parent, id: "between", x: 280, label: "Relative" },
        child,
      ],
      edges: [
        ...canvas.edges,
        { id: "other-parent", sourceId: "partner", targetId: "child", type: "parent-child" },
      ],
    }} />);

    expect(screen.getByRole("img", { name: "male: Child" }))
      .toHaveAttribute("transform", "translate(180, 230)");
  });
});

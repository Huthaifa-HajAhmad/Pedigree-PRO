import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { computeLegendItems } from "@/lib/exporters/legend";
import type { ExportNode } from "@/lib/exporters/types";

const noop = vi.fn();
const baseNode: PedigreeNode = {
  id: "n1", type: "male", affected: false, carrier: false, deceased: false, proband: false,
  label: "", age: "", x: 0, y: 0,
};

function renderNode(node: Partial<PedigreeNode>) {
  return render(
    <svg>
      <NodeShape
        node={{ ...baseNode, ...node }}
        selected={false}
        isLinkSource={false}
        invalid={false}
        onClick={noop}
        onDragStart={noop}
        onContextMenu={noop}
        onDoubleClick={noop}
      />
    </svg>,
  );
}

const textWith = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll("text")).find((t) => t.textContent === text);

describe("NodeShape draws a ? under a symbol whose phenotype is recorded as not examined", () => {
  it("draws the ? when the stored status is unknown", () => {
    const { container } = renderNode({ phenotypeStatus: "unknown" });
    expect(textWith(container, "?")).toBeDefined();
  });

  it("draws no ? when no status is stored", () => {
    const { container } = renderNode({});
    expect(textWith(container, "?")).toBeUndefined();
  });

  it("draws no ? for a recorded affected or unaffected status", () => {
    expect(textWith(renderNode({ phenotypeStatus: "affected", affected: true }).container, "?")).toBeUndefined();
    expect(textWith(renderNode({ phenotypeStatus: "unaffected" }).container, "?")).toBeUndefined();
  });

  it("puts the label below the ? so the two do not overlap", () => {
    const { container } = renderNode({ phenotypeStatus: "unknown", label: "II-1" });
    const mark = Number(textWith(container, "?")?.getAttribute("y"));
    const label = Number(textWith(container, "II-1")?.getAttribute("y"));
    expect(mark).toBeGreaterThan(0);
    expect(label).toBeGreaterThan(mark + 10);
  });

  it("keeps the ? in the label colour", () => {
    const { container } = renderNode({ phenotypeStatus: "unknown" });
    expect(textWith(container, "?")?.getAttribute("fill")).toBe("hsl(var(--foreground))");
  });
});

describe("legend lists the ? marker only when a node has a recorded unknown status", () => {
  const exportNode = (over: Partial<ExportNode>): ExportNode => ({
    id: "n1", type: "male", affected: false, carrier: false, deceased: false, proband: false,
    label: "", age: "", x: 0, y: 0, ...over,
  });
  const labels = (nodes: ExportNode[]) => computeLegendItems({ nodes, edges: [] }).map((i) => i.label);

  it("adds Not examined (?) when a node's status is recorded as unknown", () => {
    expect(labels([exportNode({ phenotypeStatus: "unknown" })])).toContain("Not examined (?)");
  });

  it("does not add it for a pregnancy with no stored status", () => {
    expect(labels([exportNode({ type: "pregnancy" })])).not.toContain("Not examined (?)");
  });
});

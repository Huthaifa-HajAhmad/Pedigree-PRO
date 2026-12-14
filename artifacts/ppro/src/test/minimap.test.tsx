import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { Minimap, computeMinimapProjection } from "@/features/pedigree-editor/overlay/Minimap";

const baseNode = {
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "",
  age: "",
};

const tallNodes: PedigreeNode[] = [
  { id: "b_parent", x: 500, y: 100, type: "male", ...baseNode },
  { id: "a_parent", x: 400, y: 100, type: "female", ...baseNode },
  { id: "c1", x: 450, y: 300, type: "unknown", ...baseNode },
  { id: "c2", x: 450, y: 700, type: "male", ...baseNode },
];

const sampleEdges: PedigreeEdge[] = [
  // Reversed source/target x order + duplicate couple edge
  { id: "e_c1", sourceId: "b_parent", targetId: "a_parent", type: "couple" },
  { id: "e_c2", sourceId: "a_parent", targetId: "b_parent", type: "couple" },
  // Both parents have parent-child edges to c1 (b_parent > a_parent alphabetically)
  { id: "e_pc1", sourceId: "b_parent", targetId: "c1", type: "parent-child" },
  { id: "e_pc2", sourceId: "a_parent", targetId: "c1", type: "parent-child" },
];

describe("Minimap", () => {
  it("computes a uniform-aspect projection matching mmW/mmH with zero letterboxing", () => {
    const mmW = 168;
    const mmH = 104;
    const proj = computeMinimapProjection(tallNodes, mmW, mmH);

    expect(proj.mapW / proj.mapH).toBeCloseTo(mmW / mmH, 5);
    expect(proj.mapW).toBeCloseTo(mmW * proj.scale, 5);
    expect(proj.mapH).toBeCloseTo(mmH * proj.scale, 5);
    // Center of projection matches center of node bounding box (x: 400..500 -> 450, y: 100..700 -> 400)
    expect(proj.mapMinX + proj.mapW / 2).toBeCloseTo(450, 3);
    expect(proj.mapMinY + proj.mapH / 2).toBeCloseTo(400, 3);
  });

  it("pans using uniform projected coordinates on click", () => {
    const onPan = vi.fn();
    const mmW = 168;
    const mmH = 104;
    const proj = computeMinimapProjection(tallNodes, mmW, mmH);

    const { container } = render(
      <Minimap
        nodes={tallNodes}
        edges={sampleEdges}
        viewBox={{ x: 0, y: 0 }}
        vbW={700}
        vbH={450}
        mmW={mmW}
        mmH={mmH}
        zoom={0.5}
        onPan={onPan}
      />,
    );

    const svg = container.querySelector("svg")!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
      left: 10,
      top: 20,
      width: mmW,
      height: mmH,
      right: 10 + mmW,
      bottom: 20 + mmH,
      x: 10,
      y: 20,
      toJSON: () => {},
    });

    // Click at exact center of the minimap -> should pan to pedigree center (450, 400)
    fireEvent.click(svg, { clientX: 10 + mmW / 2, clientY: 20 + mmH / 2 });
    expect(onPan).toHaveBeenCalledTimes(1);
    const [cx, cy] = onPan.mock.calls[0]!;
    expect(cx).toBeCloseTo(450, 2);
    expect(cy).toBeCloseTo(400, 2);

    // Click at top-left quarter (25%, 25%)
    fireEvent.click(svg, { clientX: 10 + mmW * 0.25, clientY: 20 + mmH * 0.25 });
    const [qX, qY] = onPan.mock.calls[1]!;
    expect(qX).toBeCloseTo(proj.mapMinX + proj.mapW * 0.25, 2);
    expect(qY).toBeCloseTo(proj.mapMinY + proj.mapH * 0.25, 2);
  });

  it("drags the viewport smoothly by uniform scale and suppresses click-after-drag jump", () => {
    const onPan = vi.fn();
    const mmW = 168;
    const mmH = 104;
    const proj = computeMinimapProjection(tallNodes, mmW, mmH);

    const { container } = render(
      <Minimap
        nodes={tallNodes}
        edges={sampleEdges}
        viewBox={{ x: 100, y: 150 }}
        vbW={700}
        vbH={450}
        mmW={mmW}
        mmH={mmH}
        zoom={0.5}
        onPan={onPan}
      />,
    );

    const svg = container.querySelector("svg")!;
    const viewportRect = screen.getByTestId("minimap-viewport");

    fireEvent.pointerDown(viewportRect, { pointerId: 1, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(viewportRect, { pointerId: 1, clientX: 60, clientY: 70 });
    fireEvent.pointerUp(viewportRect, { pointerId: 1, clientX: 60, clientY: 70 });
    // Simulated trailing click fired by browser after pointerup
    fireEvent.click(svg, { clientX: 10, clientY: 10 });

    expect(onPan).toHaveBeenCalledTimes(1);
    const [cx, cy] = onPan.mock.calls[0]!;
    expect(cx).toBeCloseTo(100 + 10 * proj.scale + 350, 2);
    expect(cy).toBeCloseTo(150 + 20 * proj.scale + 225, 2);
  });

  it("deduplicates couple edges, orders endpoints left-to-right, and groups shared families symmetrically", () => {
    const { container } = render(
      <Minimap
        nodes={tallNodes}
        edges={sampleEdges}
        viewBox={{ x: 0, y: 0 }}
        vbW={1400}
        vbH={900}
        mmW={168}
        mmH={104}
        zoom={1}
        onPan={vi.fn()}
      />,
    );

    // Exactly 1 couple <line> between a_parent (400) and b_parent (500), ordered left -> right
    const lines = Array.from(container.querySelectorAll("line"));
    expect(lines).toHaveLength(1);
    expect(Number(lines[0]!.getAttribute("x1"))).toBeLessThan(Number(lines[0]!.getAttribute("x2")));

    // Exactly 1 parent drop path + 1 child drop path (no duplicate stem for b_parent > a_parent)
    const paths = Array.from(container.querySelectorAll("path"));
    expect(paths).toHaveLength(2);
  });

  it("displays zoom percentage and invokes onFitToScreen when Fit is clicked", () => {
    const onFit = vi.fn();
    render(
      <Minimap
        nodes={tallNodes}
        edges={sampleEdges}
        viewBox={{ x: 0, y: 0 }}
        vbW={700}
        vbH={450}
        mmW={168}
        mmH={104}
        zoom={0.5}
        onPan={vi.fn()}
        onFitToScreen={onFit}
      />,
    );

    expect(screen.getByTestId("minimap-zoom")).toHaveTextContent("200%");
    fireEvent.click(screen.getByRole("button", { name: /fit pedigree to screen/i }));
    expect(onFit).toHaveBeenCalledTimes(1);
  });

  it("renders separate family drop stems for remarried parents", () => {
    const remarriedNodes: PedigreeNode[] = [
      { id: "s1", x: 300, y: 100, type: "male", ...baseNode },
      { id: "p", x: 400, y: 100, type: "female", ...baseNode },
      { id: "s2", x: 500, y: 100, type: "male", ...baseNode },
      { id: "c1", x: 350, y: 240, type: "unknown", ...baseNode },
      { id: "c2", x: 450, y: 240, type: "unknown", ...baseNode },
    ];
    const remarriedEdges: PedigreeEdge[] = [
      { id: "ec1", sourceId: "s1", targetId: "p", type: "couple" },
      { id: "ec2", sourceId: "p", targetId: "s2", type: "couple" },
      { id: "ep1", sourceId: "s1", targetId: "c1", type: "parent-child" },
      { id: "ep2", sourceId: "p", targetId: "c1", type: "parent-child" },
      { id: "ep3", sourceId: "p", targetId: "c2", type: "parent-child" },
      { id: "ep4", sourceId: "s2", targetId: "c2", type: "parent-child" },
    ];

    const { container } = render(
      <Minimap
        nodes={remarriedNodes}
        edges={remarriedEdges}
        viewBox={{ x: 0, y: 0 }}
        vbW={1400}
        vbH={900}
        mmW={168}
        mmH={104}
        zoom={1}
        onPan={vi.fn()}
      />,
    );

    const ds = Array.from(container.querySelectorAll("path")).map((p) => p.getAttribute("d") || "");
    // Drop stem from (s1+p)/2 = 350 AND separate drop stem from (p+s2)/2 = 450
    expect(ds.some((d) => d.startsWith("M 350 100"))).toBe(true);
    expect(ds.some((d) => d.startsWith("M 450 100"))).toBe(true);
  });

  it("does not swallow the next click after a cancelled viewport drag", () => {
    const onPan = vi.fn();
    const mmW = 168;
    const mmH = 104;
    const { container } = render(
      <Minimap
        nodes={tallNodes}
        edges={sampleEdges}
        viewBox={{ x: 100, y: 150 }}
        vbW={700}
        vbH={450}
        mmW={mmW}
        mmH={mmH}
        zoom={0.5}
        onPan={onPan}
      />,
    );

    const svg = container.querySelector("svg")!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: mmW,
      height: mmH,
      right: mmW,
      bottom: mmH,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    const viewportRect = screen.getByTestId("minimap-viewport");

    fireEvent.pointerDown(viewportRect, { pointerId: 1, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(viewportRect, { pointerId: 1, clientX: 60, clientY: 70 });
    fireEvent.pointerCancel(viewportRect, { pointerId: 1 });
    onPan.mockClear();

    fireEvent.click(svg, { clientX: mmW / 2, clientY: mmH / 2 });
    expect(onPan).toHaveBeenCalledTimes(1);
  });
});

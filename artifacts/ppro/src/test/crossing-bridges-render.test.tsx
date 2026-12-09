import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { SibshipGroup } from "@/features/pedigree-editor/canvas/SibshipGroup";
import { connectorGeometryKey } from "@/features/pedigree-editor/canvas/connector-geometry-cache";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const baseNode = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number, type: PedigreeNode["type"] = "male"): PedigreeNode =>
  ({ id, x, y, type, ...baseNode });

describe("EdgeLine bridges", () => {
  // Couple e1 spans x 100 to 300 on track 1 (y 192). Consanguinity e2 spans x 200 to 400 on
  // track 0 (y 184). The right leg of e1 at x=300 crosses e2's horizontal line once.
  const nodes = [
    person("n1", 100, 150), person("n2", 200, 150, "female"),
    person("n3", 300, 150), person("n4", 400, 150, "female"),
  ];
  const edges: PedigreeEdge[] = [
    { id: "e1", type: "couple", sourceId: "n1", targetId: "n3" },
    { id: "e2", type: "consanguinity", sourceId: "n2", targetId: "n4" },
  ];

  it("hops both strokes of a double line over a crossing leg", () => {
    const markup = renderToStaticMarkup(createElement(EdgeLine, {
      edge: edges[1]!,
      nodes,
      edges,
      invalid: false,
      geometryKey: connectorGeometryKey(nodes, undefined, ["n2", "n4"], edges),
    }));
    const paths = markup.match(/<path [^>]*d="[^"]*"/g) ?? [];
    expect(paths).toHaveLength(2);
    // Each stroke has one hop centred on x=300, so both paths contain the arc that ends at x=306.
    for (const path of paths) {
      expect(path).toMatch(/A 6 6 0 0 1 306 /);
    }
  });

  it("centres a drop's hop on its crossing even when the crossing is close to where the drop starts", () => {
    // Parent p sits between loop ends a and b, so the loop runs at y=154. The drop starts at the
    // bottom of p (y=142), only 12 px above the loop. The hop must be a circle of radius 6 around y=154.
    const family = [
      person("a", 50, 120), person("p", 150, 120, "female"), person("b", 250, 120),
      person("c", 150, 300),
    ];
    const familyEdges: PedigreeEdge[] = [
      { id: "loop", type: "couple", sourceId: "a", targetId: "b" },
      { id: "pc", type: "parent-child", sourceId: "p", targetId: "c" },
    ];
    const markup = renderToStaticMarkup(createElement(SibshipGroup, {
      parentIds: ["p"],
      childIds: ["c"],
      nodes: family,
      edges: familyEdges,
      invalid: false,
      geometryKey: "close-hop",
    }));
    expect(markup).toContain("L 150 148 A 6 6 0 0 1 150 160");
  });
});

describe("SibshipGroup drop without a couple line", () => {
  it("starts the drop below the parents, not in the gap at symbol height", () => {
    // Two parents with a child but no couple edge between them. The drop has nothing to start
    // on, so it must start below the parents' symbols (their bottom edge is at y=142).
    const family = [person("p1", 100, 120), person("p2", 200, 120, "female"), person("c", 150, 300)];
    const familyEdges: PedigreeEdge[] = [
      { id: "pc1", type: "parent-child", sourceId: "p1", targetId: "c" },
      { id: "pc2", type: "parent-child", sourceId: "p2", targetId: "c" },
    ];
    const markup = renderToStaticMarkup(createElement(SibshipGroup, {
      parentIds: ["p1", "p2"],
      childIds: ["c"],
      nodes: family,
      edges: familyEdges,
      invalid: false,
      geometryKey: "no-couple-drop",
    }));
    const startY = Number(markup.match(/d="M 150 ([\d.]+)/)?.[1]);
    expect(startY).toBeGreaterThanOrEqual(142);
  });
});

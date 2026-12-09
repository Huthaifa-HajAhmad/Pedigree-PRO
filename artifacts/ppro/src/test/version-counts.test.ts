import { describe, it, expect } from "vitest";
import { countNodesAndCouples } from "../../../../lib/browser-backend/src/version-counts";

describe("countNodesAndCouples (the rule the desktop build also follows)", () => {
  it("counts people in the nodes array and partnership edges by type", () => {
    const canvas = JSON.stringify({
      nodes: [{ id: "a" }, { id: "b" }, { id: "c" }],
      edges: [{ type: "couple" }, { type: "separated" }, { type: "parent-child" }],
    });

    expect(countNodesAndCouples(canvas)).toEqual({ nodes: 3, couples: 2 });
  });

  it("counts an unreadable canvas as empty", () => {
    expect(countNodesAndCouples("not json")).toEqual({ nodes: 0, couples: 0 });
  });

  it("counts nodes only when nodes is an array", () => {
    expect(countNodesAndCouples(JSON.stringify({ nodes: "abc" }))).toEqual({ nodes: 0, couples: 0 });
  });

  it("skips edges that are not objects instead of failing", () => {
    const canvas = JSON.stringify({ nodes: [{ id: "a" }], edges: [null, "couple", { type: "couple" }] });

    expect(countNodesAndCouples(canvas)).toEqual({ nodes: 1, couples: 1 });
  });

  it("counts zero couples when edges is not an array", () => {
    const canvas = JSON.stringify({ nodes: [{ id: "a" }], edges: { type: "couple" } });

    expect(countNodesAndCouples(canvas)).toEqual({ nodes: 1, couples: 0 });
  });
});

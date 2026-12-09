import { describe, it, expect } from "vitest";
import { shadingAfterToggle } from "@/features/pedigree-editor/panels/properties/quadrant-shading/quadrant-shading";

const none = { q1: false, q2: false, q3: false, q4: false };

describe("shadingAfterToggle", () => {
  it("stores a single shaded quadrant by its id and marks the node affected", () => {
    expect(shadingAfterToggle(none, "q3", true)).toEqual({ shading: "q3", affected: true });
  });

  it("joins several shaded quadrants in order", () => {
    const current = { q1: true, q2: false, q3: true, q4: false };
    expect(shadingAfterToggle(current, "q2", true)).toEqual({ shading: "q1,q2,q3", affected: true });
  });

  it("stores 'solid' when all four quadrants are shaded", () => {
    const current = { q1: true, q2: true, q3: true, q4: false };
    expect(shadingAfterToggle(current, "q4", true)).toEqual({ shading: "solid", affected: true });
  });

  it("clears the shading and the affected flag when the last quadrant is unticked", () => {
    const current = { q1: false, q2: false, q3: true, q4: false };
    expect(shadingAfterToggle(current, "q3", false)).toEqual({ shading: undefined, affected: false });
  });

  it("removes only the unticked quadrant and keeps the rest", () => {
    const current = { q1: true, q2: true, q3: false, q4: false };
    expect(shadingAfterToggle(current, "q1", false)).toEqual({ shading: "q2", affected: true });
  });
});

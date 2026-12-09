import { describe, it, expect } from "vitest";
import { layoutFailureDescription } from "../features/pedigree-editor/hooks/use-layout-failure-notice";

describe("layoutFailureDescription", () => {
  it("names the people outside the document size and says what to do", () => {
    const text = layoutFailureDescription("document_bounds_exceeded", ["Ann", "Bo"]);
    expect(text).toContain("Ann, Bo");
    expect(text).toContain("Enlarge the document size");
  });

  it("names the pinned people in the way and says what to do", () => {
    const text = layoutFailureDescription("pinned_conflict", ["Ann"]);
    expect(text).toContain("Ann");
    expect(text).toContain("Move or unpin them");
  });

  it("lists at most five names and counts the rest", () => {
    const names = ["A", "B", "C", "D", "E", "F", "G"];
    expect(layoutFailureDescription("pinned_conflict", names)).toContain("A, B, C, D, E and 2 more");
  });
});

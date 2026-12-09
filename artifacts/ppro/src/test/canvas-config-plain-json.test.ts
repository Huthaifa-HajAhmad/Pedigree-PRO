import { describe, expect, it } from "vitest";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/canvas/config";

describe("canvas config", () => {
  // The crossing cache key is built from JSON text (see crossing-coordinates.ts). This fails if a
  // default setting is a Set, a Map, a function or any other value that JSON cannot store exactly.
  it("holds only plain JSON values", () => {
    expect(JSON.parse(JSON.stringify(DEFAULT_CANVAS_CONFIG))).toStrictEqual(DEFAULT_CANVAS_CONFIG);
  });
});

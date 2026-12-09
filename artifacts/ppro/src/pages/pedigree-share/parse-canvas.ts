import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

const EMPTY_CANVAS: CanvasData = { nodes: [], edges: [], annotations: [] };

/** Reads the canvas JSON from a share link. Returns an empty canvas when the data is missing or not valid. */
export function parseCanvas(raw: string | null | undefined): CanvasData {
  if (!raw) return EMPTY_CANVAS;
  try {
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.nodes)
      ? { nodes: parsed.nodes ?? [], edges: parsed.edges ?? [], annotations: parsed.annotations ?? [] }
      : EMPTY_CANVAS;
  } catch {
    return EMPTY_CANVAS;
  }
}

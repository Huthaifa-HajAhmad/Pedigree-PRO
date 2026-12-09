import type { CanvasData } from "../canvas/types";
import { DEFAULT_CANVAS } from "./helpers";
import { parseAnnotation, parseEdge, parseNode } from "./canvas-parse-items";
import { parseSettings } from "./canvas-parse-settings";

/**
 * Reads a saved canvas. Anything that cannot be read, including broken JSON,
 * gives an empty canvas instead of an error.
 */
export function parseCanvas(raw: string | null | undefined): CanvasData {
  if (!raw) return DEFAULT_CANVAS;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.nodes) return DEFAULT_CANVAS;
    return {
      nodes: (parsed.nodes ?? []).map(parseNode),
      edges: (parsed.edges ?? []).map(parseEdge),
      annotations: (parsed.annotations ?? []).map(parseAnnotation),
      settings: parseSettings(parsed.settings),
    };
  } catch {
    return DEFAULT_CANVAS;
  }
}

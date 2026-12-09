import { asText, copyBooleanFields, copyFiniteNumbers } from "./ppro-sanitize-fields";
import { sanitizeNode } from "./canvas-sanitize-node";
import { sanitizeSettings } from "./canvas-sanitize-settings";

function sanitizeEdge(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  const sourceId = asText(raw.sourceId);
  const targetId = asText(raw.targetId);
  if (!id || !sourceId || !targetId) return null;

  const out: Record<string, unknown> = {
    id,
    type: asText(raw.type) ?? "couple",
    sourceId,
    targetId,
  };
  const twinGroup = asText(raw.twinGroup);
  if (twinGroup !== undefined) out.twinGroup = twinGroup;
  const twinType = asText(raw.twinType);
  if (twinType !== undefined) out.twinType = twinType;
  if (typeof raw.inverted === "boolean") out.inverted = raw.inverted;
  return out;
}

function sanitizeAnnotation(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  const nodeId = asText(raw.nodeId);
  if (!id || !nodeId) return null;

  const out: Record<string, unknown> = {
    id,
    nodeId,
    text: asText(raw.text) ?? "",
    color: asText(raw.color) ?? "",
    fontSize: Number.isFinite(Number(raw.fontSize)) ? Number(raw.fontSize) : 12,
    position: asText(raw.position) ?? "below",
  };
  copyFiniteNumbers(raw, out, ["offsetX", "offsetY", "x", "y"]);
  copyBooleanFields(raw, out, ["hidden", "bold", "italic", "uppercase"]);
  return out;
}

export function sanitizeCanvasData(canvas: any): any {
  if (!canvas || typeof canvas !== "object") {
    return { nodes: [], edges: [], annotations: [] };
  }
  const nodes = Array.isArray(canvas.nodes)
    ? canvas.nodes.map(sanitizeNode).filter(Boolean)
    : [];
  const edges = Array.isArray(canvas.edges)
    ? canvas.edges.map(sanitizeEdge).filter(Boolean)
    : [];
  const annotations = Array.isArray(canvas.annotations)
    ? canvas.annotations.map(sanitizeAnnotation).filter(Boolean)
    : [];

  return { nodes, edges, annotations, settings: sanitizeSettings(canvas.settings) };
}

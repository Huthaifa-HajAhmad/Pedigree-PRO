import type { CanvasData, PedigreeNode } from "../canvas/types";
import { GEN_GRID, NODE_GAP } from "../canvas/types";
import { coordinate, numberIfNumber, optionalBoolean, optionalString } from "./canvas-parse-scalars";

type SavedEdge = CanvasData["edges"][number];
type SavedAnnotation = CanvasData["annotations"][number];

/** Turns one saved person into a node. Missing positions get a default place in the first row. */
export function parseNode(n: any, index: number): PedigreeNode {
  return {
    id: String(n.id ?? ""),
    type: n.type || "unknown",
    affected: Boolean(n.affected),
    affectedLevel: numberIfNumber(n.affectedLevel),
    carrier: Boolean(n.carrier),
    deceased: Boolean(n.deceased),
    proband: Boolean(n.proband),
    adopted: optionalBoolean(n.adopted),
    label: String(n.label ?? ""),
    age: String(n.age ?? ""),
    dob: optionalString(n.dob),
    condition: optionalString(n.condition),
    notes: optionalString(n.notes),
    insideText: optionalString(n.insideText),
    x: coordinate(n.x, (index + 1) * NODE_GAP),
    y: coordinate(n.y, GEN_GRID),
    pinned: Boolean(n.pinned),
    color: optionalString(n.color),
    genotype: optionalString(n.genotype),
    shading: optionalString(n.shading),
    genotype2: optionalString(n.genotype2),
    additionalGenotypes: Array.isArray(n.additionalGenotypes) ? n.additionalGenotypes.map(String) : undefined,
  };
}

export function parseEdge(e: any): SavedEdge {
  return {
    id: String(e.id ?? ""),
    type: e.type || "couple",
    sourceId: String(e.sourceId ?? ""),
    targetId: String(e.targetId ?? ""),
    twinGroup: optionalString(e.twinGroup),
    twinType: optionalString(e.twinType) as SavedEdge["twinType"],
    inverted: optionalBoolean(e.inverted),
  };
}

export function parseAnnotation(a: any): SavedAnnotation {
  return {
    id: String(a.id ?? ""),
    nodeId: String(a.nodeId ?? ""),
    text: String(a.text ?? ""),
    color: String(a.color ?? ""),
    fontSize: Number(a.fontSize ?? 12),
    position: a.position || "below",
    offsetX: numberIfNumber(a.offsetX),
    offsetY: numberIfNumber(a.offsetY),
    hidden: optionalBoolean(a.hidden),
    bold: optionalBoolean(a.bold),
    italic: optionalBoolean(a.italic),
    uppercase: optionalBoolean(a.uppercase),
    x: numberIfNumber(a.x),
    y: numberIfNumber(a.y),
  };
}

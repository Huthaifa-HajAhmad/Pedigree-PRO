import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeNode } from "./types";
import { UNKNOWN_MARK_ROW } from "./UnknownStatusMark";

const ERR = "#FF4040";
const DIFF_DELETED = "#EF4444";
const DIFF_ADDED = "#10B981";
const DIFF_MODIFIED = "#F59E0B";

// The colours, sizes and styles that decide how one person's symbol looks on the canvas.
export interface NodeLook {
  highlight: string;
  stroke: string;
  fill: string;
  glow: { filter?: string };
  strokeWidth: number;
  strokeDash: string | undefined;
  // The shading style, such as "solid", "striped" or "left-half".
  sStyle: string;
  fillShadingColor: string;
  isStillbirth: boolean;
  // Symbol size in canvas units. A stillbirth is drawn at 65% of the normal size.
  S: number;
  // How far the labels move down when the "?" mark sits under the symbol.
  markRow: number;
  carrierR: number;
}

export interface NodeLookInput {
  node: PedigreeNode;
  selected: boolean;
  isLinkSource: boolean;
  invalid: boolean;
  diffStatus?: "added" | "deleted" | "modified" | null;
  config: CanvasConfig;
}

function strokeColor(input: NodeLookInput, highlight: string): string {
  const { invalid, diffStatus, selected, isLinkSource, config } = input;
  if (invalid) return ERR;
  if (diffStatus === "deleted") return DIFF_DELETED;
  if (diffStatus === "added") return DIFF_ADDED;
  if (diffStatus === "modified") return DIFF_MODIFIED;
  if (selected || isLinkSource) return highlight;
  return config.nodeStrokeColor || "hsl(var(--foreground) / 0.75)";
}

function fillColor(node: PedigreeNode, invalid: boolean, sStyle: string, fillShadingColor: string): string {
  if (invalid) return "rgba(255,64,64,0.07)";
  if (sStyle === "solid") return fillShadingColor;
  if (sStyle === "striped") return "url(#shading-striped)";
  if (sStyle === "cross-hatched") return "url(#shading-cross-hatched)";
  if (sStyle === "dots") return "url(#shading-dots)";
  if (node.color2 && ["left-half", "right-half", "top-half", "bottom-half", "quadrant"].includes(sStyle)) return node.color2;
  if (node.carrier) return "hsl(var(--primary) / 0.08)";
  return "hsl(var(--card))";
}

// The glow around a symbol that needs attention: invalid, modified, or selected or chosen as a link source.
function glowStyle(input: NodeLookInput, highlight: string): { filter?: string } {
  const { invalid, diffStatus, selected, isLinkSource } = input;
  if (invalid) return { filter: `drop-shadow(0 0 6px ${ERR})` };
  if (diffStatus === "modified") return { filter: `drop-shadow(0 0 6px ${DIFF_MODIFIED})` };
  if (selected || isLinkSource) return { filter: `drop-shadow(0 0 7px ${highlight})` };
  return {};
}

// Works out the look of one person's symbol from the person, the selection state and the drawing settings.
export function nodeLook(input: NodeLookInput): NodeLook {
  const { node, selected, isLinkSource, invalid, diffStatus, config } = input;
  const highlight = isLinkSource ? "#00BFFF" : "hsl(var(--primary))";
  const fillShadingColor = node.color || "hsl(var(--foreground))";
  const sStyle = node.shading || (node.affected ? "solid" : "none");
  const isStillbirth = !!node.stillbirth;
  return {
    highlight,
    stroke: strokeColor(input, highlight),
    fill: fillColor(node, invalid, sStyle, fillShadingColor),
    glow: glowStyle(input, highlight),
    strokeWidth: selected || isLinkSource || invalid || diffStatus ? config.edgeWidthSelected : config.edgeWidthNormal,
    strokeDash: (diffStatus === "deleted" || diffStatus === "added") ? "4 3" : undefined,
    sStyle,
    fillShadingColor,
    isStillbirth,
    S: config.nodeSize * (isStillbirth ? 0.65 : 1.0),
    markRow: node.phenotypeStatus === "unknown" ? UNKNOWN_MARK_ROW : 0,
    carrierR: config.carrierDotRadius,
  };
}

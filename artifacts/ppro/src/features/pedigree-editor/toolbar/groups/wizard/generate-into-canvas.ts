import { computeAutoLayoutChecked } from "@/lib/auto-layout";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { generateWizardPedigree } from "./generator";
import type { PedigreeWizardConfig, PedigreeWizardDialogProps } from "./types";

type GeneratedPedigree = ReturnType<typeof generateWizardPedigree>;

/** Lays out the generated people, then merges them into the canvas (replace) or next to it (append). */
function layoutGenerated(
  prev: CanvasData,
  rawData: GeneratedPedigree,
  mode: "replace" | "append",
  canvasConfig: CanvasConfig,
) {
  const layoutOptions = { coupleSpacing: canvasConfig.coupleSpacing ?? NODE_GAP };
  const finalNodes = [...rawData.nodes];
  const finalEdges = [...rawData.edges];

  if (mode === "replace") {
    const layout = computeAutoLayoutChecked(finalNodes, finalEdges, false, layoutOptions, undefined, canvasConfig.documentBounds);
    if (!layout.ok) {
      return layout;
    }
    const layoutResult = layout.nodes;
    const mapped = finalNodes.map((n) => {
      const l = layoutResult.find((r) => r.id === n.id);
      return l ? { ...n, x: l.x, y: l.y } : n;
    });
    return { nodes: mapped, edges: finalEdges, annotations: [] };
  }

  const maxX = prev.nodes.reduce((max, node) => Math.max(max, node.x), 0);
  const shiftX = prev.nodes.length > 0 ? maxX + 200 : 0;

  const shiftedNodes = finalNodes.map((n) => ({ ...n, x: n.x + shiftX }));
  const mergedNodes = [...prev.nodes, ...shiftedNodes];
  const mergedEdges = [...prev.edges, ...finalEdges];

  const layout = computeAutoLayoutChecked(mergedNodes, mergedEdges, true, layoutOptions, undefined, canvasConfig.documentBounds);
  if (!layout.ok) {
    return layout;
  }
  const layoutResult = layout.nodes;
  const mapped = mergedNodes.map((n) => {
    const l = layoutResult.find((r) => r.id === n.id);
    return l ? { ...n, x: l.x, y: l.y } : n;
  });

  return { nodes: mapped, edges: mergedEdges, annotations: prev.annotations || [] };
}

/**
 * Builds the wizard pedigree and writes it to the canvas.
 * A replace on a non-empty canvas asks the user to confirm first.
 */
export function generateIntoCanvas({
  config,
  mode,
  canvasHasNodes,
  canvasConfig,
  updateCanvas,
  openConfirm,
  onClose,
}: {
  config: PedigreeWizardConfig;
  mode: "replace" | "append";
  canvasHasNodes: boolean;
  canvasConfig: CanvasConfig;
  updateCanvas: PedigreeWizardDialogProps["updateCanvas"];
  openConfirm: PedigreeWizardDialogProps["openConfirm"];
  onClose: () => void;
}) {
  const rawData = generateWizardPedigree(config, `w${Date.now()}_`);
  if (rawData.nodes.length === 0) return;

  const commit = (prev: CanvasData) => layoutGenerated(prev, rawData, mode, canvasConfig);

  if (mode === "replace" && canvasHasNodes) {
    openConfirm(
      "Clear Canvas & Build",
      "Are you sure you want to clear your current canvas and start a new pedigree? This will clear local undo history.",
      () => {
        updateCanvas(commit);
        onClose();
      }
    );
  } else {
    updateCanvas(commit);
    onClose();
  }
}

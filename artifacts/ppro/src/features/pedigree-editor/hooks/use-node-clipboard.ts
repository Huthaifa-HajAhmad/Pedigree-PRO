import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { pasteClipboardOnto, pasteOffset, type NodeClipboardData } from "../utils/clipboard-paste";
import { toast } from "@/hooks/use-toast";

// Module-level ephemeral clipboard (15-minute auto-expiry, zero disk persistence)
const CLIPBOARD_LIFETIME_MS = 15 * 60 * 1000;
let inMemoryClipboard: NodeClipboardData | null = null;
let clipboardTimeoutId: ReturnType<typeof setTimeout> | null = null;

export function clearNodeClipboard(): void {
  inMemoryClipboard = null;
  if (clipboardTimeoutId) {
    clearTimeout(clipboardTimeoutId);
    clipboardTimeoutId = null;
  }
  try {
    localStorage.removeItem("ppro_node_clipboard");
  } catch {}
}

function copyToClipboard(state: PedigreeEditorState): number {
  const selected = state.selectedIds;
  const nodesToCopy = state.canvas.nodes.filter(n => selected.has(n.id));
  const edgesToCopy = state.canvas.edges.filter(e => selected.has(e.sourceId) && selected.has(e.targetId));
  const annotationsToCopy = state.canvas.annotations?.filter(a => selected.has(a.nodeId)) ?? [];

  inMemoryClipboard = {
    nodes: nodesToCopy,
    edges: edgesToCopy,
    annotations: annotationsToCopy,
    expiresAt: Date.now() + CLIPBOARD_LIFETIME_MS,
  };

  if (clipboardTimeoutId) {
    clearTimeout(clipboardTimeoutId);
  }
  clipboardTimeoutId = setTimeout(() => {
    inMemoryClipboard = null;
    clipboardTimeoutId = null;
  }, CLIPBOARD_LIFETIME_MS);

  // Clean up any legacy plaintext key
  try {
    localStorage.removeItem("ppro_node_clipboard");
  } catch {}

  return nodesToCopy.length;
}

export function useNodeClipboard(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  mouseCoordsRef: React.MutableRefObject<{ x: number; y: number } | null>,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const copySelectedNodes = useCallback(() => {
    if (stateRef.current.selectedIds.size === 0) return;
    const copiedCount = copyToClipboard(stateRef.current);
    toast({
      title: "Copied to Clipboard",
      description: `Copied ${copiedCount} node${copiedCount !== 1 ? "s" : ""} to clipboard (in-memory, auto-clears in 15m).`,
    });
  }, [stateRef, toast]);

  const pasteNodes = useCallback(() => {
    if (!inMemoryClipboard || Date.now() > inMemoryClipboard.expiresAt) {
      inMemoryClipboard = null;
      return;
    }
    const clip = inMemoryClipboard;
    const { dx, dy } = pasteOffset(clip.nodes, mouseCoordsRef.current);
    const pastedIds: string[] = [];

    dispatch({
      type: "UPDATE_CANVAS",
      updater: (p) => {
        const result = pasteClipboardOnto(p, clip, dx, dy);
        pastedIds.push(...result.newIds);
        return result.canvas;
      },
    });

    if (pastedIds.length > 0) {
      dispatch({ type: "SET_STATE", patch: { selectedIds: new Set(pastedIds) } });
    }
    const pastedCount = clip.nodes.length;
    toast({
      title: "Pasted from Clipboard",
      description: `Pasted ${pastedCount} node${pastedCount !== 1 ? "s" : ""} onto the canvas.`,
    });
  }, [mouseCoordsRef, dispatch]);

  return { copySelectedNodes, pasteNodes };
}

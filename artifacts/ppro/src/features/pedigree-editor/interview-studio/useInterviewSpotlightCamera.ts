import { useEffect, useMemo, useRef } from "react";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorAction } from "@/features/pedigree-editor/context/types";

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function collectNeighbors(edges: readonly PedigreeEdge[], focusId: string): Set<string> {
  const neighbors = new Set<string>([focusId]);
  const parentIds: string[] = [];

  for (const e of edges) {
    if (e.type === "parent-child") {
      if (e.targetId === focusId) {
        neighbors.add(e.sourceId);
        parentIds.push(e.sourceId);
      } else if (e.sourceId === focusId) {
        neighbors.add(e.targetId);
      }
    } else if (COUPLE_TYPES.has(e.type)) {
      if (e.sourceId === focusId) neighbors.add(e.targetId);
      else if (e.targetId === focusId) neighbors.add(e.sourceId);
    }
  }

  if (parentIds.length > 0) {
    const parentSet = new Set(parentIds);
    for (const e of edges) {
      if (e.type === "parent-child" && parentSet.has(e.sourceId)) {
        neighbors.add(e.targetId);
      }
    }
  }

  return neighbors;
}

export interface UseInterviewSpotlightCameraParams {
  enabled: boolean;
  spotlightOn: boolean;
  isDragging?: boolean;
  mode: "listen" | "sweep" | "summary";
  canvas: CanvasData;
  focusNodeId: string | undefined;
  viewBox: { x: number; y: number; zoom: number };
  vbW: number;
  vbH: number;
  dispatch: React.Dispatch<PedigreeEditorAction>;
}

/**
 * Computes the 1-hop neighborhood set for spotlight dimming and smoothly frames
 * focused relatives above the bottom Flight Deck when focus changes.
 */
export function useInterviewSpotlightCamera({
  enabled,
  spotlightOn,
  isDragging = false,
  mode,
  canvas,
  focusNodeId,
  viewBox,
  vbW,
  vbH,
  dispatch,
}: UseInterviewSpotlightCameraParams): { spotlightNeighborIds: Set<string> | null } {
  const lastFocusedKeyRef = useRef<string | null>(null);
  const viewBoxRef = useRef({ viewBox, vbW, vbH });
  viewBoxRef.current = { viewBox, vbW, vbH };

  const spotlightNeighborIds = useMemo(() => {
    if (!enabled || !spotlightOn || mode === "summary" || !focusNodeId) return null;
    if (!canvas.nodes.some((n) => n.id === focusNodeId)) return null;
    return collectNeighbors(canvas.edges, focusNodeId);
  }, [enabled, spotlightOn, mode, focusNodeId, canvas.nodes, canvas.edges]);

  useEffect(() => {
    if (!enabled) {
      lastFocusedKeyRef.current = null;
      return;
    }
    if (isDragging) return;

    const targetNode =
      mode !== "summary" && focusNodeId ? (canvas.nodes.find((n) => n.id === focusNodeId) ?? null) : null;
    const focusKey =
      mode === "summary" || !spotlightOn
        ? "overview"
        : targetNode
          ? `${mode}:${targetNode.id}:${Math.round(targetNode.x)}:${Math.round(targetNode.y)}`
          : null;
    if (!focusKey || focusKey === lastFocusedKeyRef.current) return;
    lastFocusedKeyRef.current = focusKey;

    const { viewBox: curVb, vbW: curW, vbH: curH } = viewBoxRef.current;

    if (focusKey === "overview") {
      const visible = canvas.nodes;
      if (visible.length === 0) return;
      const xs = visible.map((n: PedigreeNode) => n.x);
      const ys = visible.map((n: PedigreeNode) => n.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const zoom = Math.max(
        0.58,
        ((Math.max(...xs) - Math.min(...xs) + 200) * curVb.zoom) / curW,
        ((Math.max(...ys) - Math.min(...ys) + 180) * curVb.zoom) / curH,
      );
      dispatch({
        type: "SET_STATE",
        patch: { viewBox: { x: cx - (curW * zoom) / curVb.zoom / 2, y: cy - (curH * zoom) / curVb.zoom / 2, zoom } },
      });
      return;
    }

    if (!targetNode) return;

    const zoom = 0.58;
    const width = (curW * zoom) / curVb.zoom;
    const height = (curH * zoom) / curVb.zoom;
    const top = Math.min(...canvas.nodes.map((n) => n.y));
    const offset = Math.min(height * 0.26, (targetNode.y - top) / 2);
    dispatch({
      type: "SET_STATE",
      patch: {
        viewBox: {
          zoom,
          x: targetNode.x - width / 2,
          y: targetNode.y - height / 2 - offset,
        },
      },
    });
  }, [enabled, spotlightOn, isDragging, mode, focusNodeId, canvas.nodes, dispatch]);

  return { spotlightNeighborIds };
}

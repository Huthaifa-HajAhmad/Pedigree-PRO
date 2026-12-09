import { useMemo } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorContextValue, PedigreeEditorState } from "@/features/pedigree-editor/context/types";

export interface PreviewDiff {
  added: Set<string>;
  deleted: Set<string>;
  modified: Set<string>;
}

/** True when a person's visible details differ between the live canvas and the version being viewed. */
function isChanged(live: PedigreeNode, preview: PedigreeNode): boolean {
  return live.type !== preview.type ||
    live.affected !== preview.affected ||
    live.carrier !== preview.carrier ||
    live.deceased !== preview.deceased ||
    live.proband !== preview.proband ||
    live.label !== preview.label ||
    live.age !== preview.age;
}

/** Compares the live canvas with the version being viewed. Lists people added, deleted or changed. */
export function computePreviewDiff(liveNodes: PedigreeNode[], previewNodes: PedigreeNode[]): PreviewDiff {
  const liveNodeIds = new Set(liveNodes.map(n => n.id));
  const previewNodeIds = new Set(previewNodes.map(n => n.id));

  const added = new Set<string>();
  const deleted = new Set<string>();
  const modified = new Set<string>();

  for (const id of liveNodeIds) {
    if (!previewNodeIds.has(id)) {
      added.add(id);
    }
  }

  const liveNodeMap = new Map(liveNodes.map(n => [n.id, n]));
  for (const pn of previewNodes) {
    const ln = liveNodeMap.get(pn.id);
    if (!ln) {
      deleted.add(pn.id);
    } else if (isChanged(ln, pn)) {
      modified.add(pn.id);
    }
  }

  return { added, deleted, modified };
}

/** The diff for the version being previewed, and the version's record (if it is loaded). */
export function usePreviewDiff(
  state: PedigreeEditorState,
  previewNodes: PedigreeNode[],
  versions: PedigreeEditorContextValue["versions"],
) {
  const diffs = useMemo<PreviewDiff>(() => {
    if (!state.isPreviewMode || !state.showVisualDiff || !state.liveCanvasCache) {
      return { added: new Set<string>(), deleted: new Set<string>(), modified: new Set<string>() };
    }
    return computePreviewDiff(state.liveCanvasCache.nodes, previewNodes);
  }, [state.isPreviewMode, state.showVisualDiff, state.liveCanvasCache, previewNodes]);

  const previewVersion = useMemo(() => {
    if (!state.previewVersionId || !versions) return null;
    return versions.find(v => v.id === state.previewVersionId) || null;
  }, [state.previewVersionId, versions]);

  return { diffs, previewVersion };
}

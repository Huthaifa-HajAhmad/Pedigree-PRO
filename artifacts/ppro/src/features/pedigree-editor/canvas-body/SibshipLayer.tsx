import React, { memo, useMemo } from "react";
import { SibshipGroup } from "@/features/pedigree-editor/canvas/SibshipGroup";
import type { CanvasRoutingIndex } from "@/features/pedigree-editor/canvas/canvasUtils";
import type { PedigreeNode, CanvasData, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import type { BentLineTarget } from "@/features/pedigree-editor/hooks/use-bent-line-fixes";
import type { CanvasHoverHintRequest } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { groupFamiliesByParents } from "@/lib/layout-shared";

export const SibshipLayer = memo(function SibshipLayer({
  edges,
  nodes,
  invalidEdgeIds,
  annotations = [],
  showAutoLabels,
  autoLabels,
  familyOffsets,
  onSibshipDoubleClick,
  onShowHint,
  onHideHint,
  onBentLineOpen,
  effectivePlaceholderIds,
  routingIndex,
  spotlightNeighborIds,
}: {
  edges: CanvasData["edges"];
  nodes: PedigreeNode[];
  invalidEdgeIds: Set<string>;
  annotations?: CanvasData["annotations"];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  familyOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
  onSibshipDoubleClick?: (e: React.MouseEvent) => void;
  onShowHint?: (req: CanvasHoverHintRequest) => void;
  onHideHint?: () => void;
  onBentLineOpen?: (target: BentLineTarget) => void;
  effectivePlaceholderIds?: ReadonlySet<string>;
  routingIndex?: CanvasRoutingIndex;
  spotlightNeighborIds?: ReadonlySet<string> | null;
}) {
  const groups = useMemo(() => {
    const childParents = new Map<string, string[]>();
    const coupleEdgeByPair = new Map<string, PedigreeEdge>();
    const pcEdgesByChild = new Map<string, PedigreeEdge[]>();

    for (const e of edges) {
      if (e.type === "parent-child") {
        let pList = childParents.get(e.targetId);
        if (!pList) {
          pList = [];
          childParents.set(e.targetId, pList);
        }
        pList.push(e.sourceId);

        let eList = pcEdgesByChild.get(e.targetId);
        if (!eList) {
          eList = [];
          pcEdgesByChild.set(e.targetId, eList);
        }
        eList.push(e);
      } else if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
        const pairKey = e.sourceId < e.targetId ? `${e.sourceId}|${e.targetId}` : `${e.targetId}|${e.sourceId}`;
        if (!coupleEdgeByPair.has(pairKey)) {
          coupleEdgeByPair.set(pairKey, e);
        }
      }
    }

    const familyList = groupFamiliesByParents(childParents);
    return familyList.map(({ parentIds, childIds }) => {
      const sortedParents = parentIds.length > 1 ? [...parentIds].sort() : parentIds;
      const key = sortedParents.join("|");
      const parentSet = new Set(parentIds);

      let invalid = false;
      for (const cid of childIds) {
        const childEdges = pcEdgesByChild.get(cid);
        if (!childEdges) continue;
        for (const pe of childEdges) {
          if (parentSet.has(pe.sourceId) && invalidEdgeIds.has(pe.id)) {
            invalid = true;
            break;
          }
        }
        if (invalid) break;
      }

      const coupleEdge =
        sortedParents.length === 2 ? coupleEdgeByPair.get(`${sortedParents[0]!}|${sortedParents[1]!}`) : undefined;
      return {
        key: `family-${key}`,
        parentIds,
        childIds,
        invalid,
        edgeType: (coupleEdge?.type as "couple" | "consanguinity" | "divorced" | "separated") ?? "couple",
      };
    });
  }, [edges, invalidEdgeIds]);

  return (
    <g>
      {groups.map((g) => {
        const isDimmed =
          spotlightNeighborIds !== null &&
          spotlightNeighborIds !== undefined &&
          !(
            g.parentIds.some((id) => spotlightNeighborIds.has(id)) &&
            g.childIds.some((id) => spotlightNeighborIds.has(id))
          );
        return (
          <g key={g.key} opacity={isDimmed ? 0.28 : undefined} data-spotlight-dimmed={isDimmed ? "true" : undefined}>
            <SibshipGroup
              parentIds={g.parentIds}
              childIds={g.childIds}
              nodes={nodes}
              edges={edges}
              invalid={g.invalid}
              edgeType={g.edgeType}
              annotations={annotations}
              showAutoLabels={showAutoLabels}
              autoLabels={autoLabels}
              parentOffsets={familyOffsets}
              childOffsets={familyOffsets}
              onDoubleClick={onSibshipDoubleClick}
              onShowHint={onShowHint}
              onHideHint={onHideHint}
              onBentLineOpen={onBentLineOpen}
              effectivePlaceholderIds={effectivePlaceholderIds}
              routingIndex={routingIndex}
            />
          </g>
        );
      })}
    </g>
  );
});

import React, { useMemo } from "react";
import { SibshipGroup } from "@/features/pedigree-editor/canvas/SibshipGroup";
import { connectorGeometryKey } from "@/features/pedigree-editor/canvas/connector-geometry-cache";
import { familyGroups } from "@/features/pedigree-editor/canvas/family-groups";
import type { PedigreeNode, CanvasData } from "@/features/pedigree-editor/canvas/types";

export function SibshipLayer({ edges, nodes, invalidEdgeIds, annotations = [], showAutoLabels, autoLabels, familyOffsets }: {
  edges: CanvasData["edges"];
  nodes: PedigreeNode[];
  invalidEdgeIds: Set<string>;
  annotations?: CanvasData["annotations"];
  showAutoLabels?: boolean;
  autoLabels?: Map<string, string>;
  familyOffsets?: Map<string, number>;
  childOffsets?: Map<string, number>;
}) {
  // Family structure depends only on the edges, so it is not rebuilt while people are dragged.
  const groups = useMemo(
    () => familyGroups(edges).map((g) => ({
      ...g,
      invalid: g.parentEdgeIds.some((id) => invalidEdgeIds.has(id)),
    })),
    [edges, invalidEdgeIds]
  );

  return (
    <g>
      {groups.map((g) => (
        <SibshipGroup
          key={g.key}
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
          geometryKey={connectorGeometryKey(nodes, familyOffsets, [...g.parentIds, ...g.childIds], edges)}
        />
      ))}
    </g>
  );
}

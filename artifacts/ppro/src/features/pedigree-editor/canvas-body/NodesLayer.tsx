import type { PreviewDiff } from "./use-preview-diff";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import type { useFamilyOffsets } from "@/features/pedigree-editor/canvas/use-family-offsets";
import type { useLabelShifts } from "@/features/pedigree-editor/canvas/use-label-shifts";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

interface NodesLayerProps {
  familyOffsets: ReturnType<typeof useFamilyOffsets>;
  labelShifts: ReturnType<typeof useLabelShifts>;
  nodeIdsWithEdges: Set<string>;
  diffs: PreviewDiff;
}

/** Every person on the canvas, plus faded ghosts of people who exist only in the live canvas while previewing. */
export function NodesLayer({ familyOffsets, labelShifts, nodeIdsWithEdges, diffs }: NodesLayerProps) {
  const { state, ops, memo } = usePedigreeEditor();
  const { canvas, selectedIds, linkSource, twinCandidateIds, showValidation, showAutoLabels } = state;
  const { validation, autoLabels } = memo;
  const { handleNodeClick, handleDragStart, handleNodeContextMenu, handleNodeDoubleClick } = ops;

  return (
    <>
      <g>
        {canvas.nodes.map((node) => (
          <NodeShape key={node.id} node={node}
            selected={selectedIds.has(node.id)} isLinkSource={linkSource === node.id}
            isTwinCandidate={twinCandidateIds.has(node.id)}
            invalid={showValidation && validation.invalidNodeIds.has(node.id)}
            autoLabel={showAutoLabels ? autoLabels.get(node.id) : undefined}
            hasEdges={nodeIdsWithEdges.has(node.id)}
            renderOffsetY={familyOffsets.get(node.id) ?? 0}
            labelDx={labelShifts.get(node.id) ?? 0}
            onClick={(e) => handleNodeClick(node.id, e)}
            onDragStart={(e) => handleDragStart(e, node.id)}
            onContextMenu={(e) => handleNodeContextMenu(node.id, e)}
            onDoubleClick={(e) => handleNodeDoubleClick(node.id, e)}
            diffStatus={state.isPreviewMode && state.showVisualDiff ? (diffs.deleted.has(node.id) ? "deleted" : diffs.modified.has(node.id) ? "modified" : null) : null}
          />
        ))}
      </g>

      {state.isPreviewMode && state.showVisualDiff && state.liveCanvasCache && (
        <g opacity={0.35}>
          {state.liveCanvasCache.nodes.filter(n => diffs.added.has(n.id)).map((node) => (
            <NodeShape key={`ghost-${node.id}`} node={node}
              selected={false} isLinkSource={false}
              isTwinCandidate={false}
              invalid={false}
              autoLabel={showAutoLabels ? autoLabels.get(node.id) : undefined}
              hasEdges={false}
              renderOffsetY={0}
              onClick={() => {}}
              onDragStart={() => {}}
              onContextMenu={() => {}}
              onDoubleClick={() => {}}
              diffStatus="added"
            />
          ))}
        </g>
      )}
    </>
  );
}

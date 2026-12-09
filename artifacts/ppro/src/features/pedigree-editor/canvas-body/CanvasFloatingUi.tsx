import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { CanvasOverlayManager } from "@/features/pedigree-editor/overlay/CanvasOverlayManager";
import { FindBar } from "@/features/pedigree-editor/overlay/FindBar";

/** The find bar and the corner overlays (minimap and legend) that sit on top of the canvas. */
export function CanvasFloatingUi({ isSidePanelOpen, sidePanelWidth }: { isSidePanelOpen: boolean; sidePanelWidth: number }) {
  const { state, memo, refs, dispatch } = usePedigreeEditor();
  const { canvas, viewBox, showSearch, searchQuery, searchMatchIndex, showMinimap, showLegend } = state;
  const { searchMatches, vbW, vbH, MM_W, MM_H, legendEntries } = memo;
  return (
    <>
      {showSearch && (
        <FindBar
          searchQuery={searchQuery}
          onSearchQueryChange={(q) => { dispatch({ type: "SET_STATE", patch: { searchQuery: q, searchMatchIndex: 0 } }); }}
          searchMatchesCount={searchMatches.length} searchMatchIndex={searchMatchIndex}
          onPrevMatch={() => searchMatches.length > 0 && dispatch({ type: "SET_STATE", patch: { searchMatchIndex: (searchMatchIndex - 1 + searchMatches.length) % searchMatches.length } })}
          onNextMatch={() => searchMatches.length > 0 && dispatch({ type: "SET_STATE", patch: { searchMatchIndex: (searchMatchIndex + 1) % searchMatches.length } })}
          onClose={() => { dispatch({ type: "SET_STATE", patch: { showSearch: false, searchQuery: "" } }); }}
          inputRef={refs.searchInputRef}
          onEnterKey={(shiftKey) => {
            if (searchMatches.length === 0) return;
            if (shiftKey) dispatch({ type: "SET_STATE", patch: { searchMatchIndex: (searchMatchIndex - 1 + searchMatches.length) % searchMatches.length } });
            else dispatch({ type: "SET_STATE", patch: { searchMatchIndex: (searchMatchIndex + 1) % searchMatches.length } });
          }}
        />
      )}

      <CanvasOverlayManager
        showMinimap={showMinimap}
        minimapNodes={canvas.nodes}
        minimapEdges={canvas.edges}
        viewBox={{ x: viewBox.x, y: viewBox.y }}
        vbW={vbW} vbH={vbH} mmW={MM_W} mmH={MM_H}
        nodeCount={canvas.nodes.length}
        onMinimapPan={(cx, cy) => dispatch({ type: "SET_STATE", patch: { viewBox: { ...viewBox, x: cx - vbW / 2, y: cy - vbH / 2 } } })}
        showLegend={showLegend}
        legendEntries={legendEntries}
        panelOpen={isSidePanelOpen}
        sidePanelWidth={sidePanelWidth}
      />
    </>
  );
}

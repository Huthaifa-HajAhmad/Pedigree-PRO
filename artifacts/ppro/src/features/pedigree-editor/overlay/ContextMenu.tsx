import { useMemo } from "react";
import { ContextMenuBody } from "./context-menu/ContextMenuBody";
import { buildMenuFacts, nodeRelationFacts } from "./context-menu/node-facts";
import type { ContextMenuProps } from "./context-menu/types";
import { useMenuController } from "./context-menu/use-menu-controller";

export function ContextMenu(props: ContextMenuProps) {
  const { ctxNode, canvasEdges, canvasNodes, selectedIds, position, onClose } = props;
  const relation = useMemo(() => nodeRelationFacts(ctxNode.id, canvasEdges, canvasNodes), [canvasEdges, canvasNodes, ctxNode.id]);
  const facts = buildMenuFacts(ctxNode, selectedIds, relation);
  const ui = useMenuController({ position, onClose });

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={() => {
        ui.hover.clearHoverTimers();
        if (ui.hover.expandType || ui.hover.expandAdd) { ui.hover.setExpandType(false); ui.hover.setExpandAdd(false); return; }
        onClose();
      }}
        onContextMenu={(e) => { e.preventDefault(); onClose(); }} role="presentation" />
      <div className="fixed z-50 min-w-[220px] max-h-[70vh] overflow-y-auto border border-border rounded-lg shadow-2xl bg-popover outline-none"
        ref={ui.refs.menuRef}
        role="menu" aria-label="Node context menu"
        tabIndex={0}
        style={{ left: ui.pos.x, top: ui.pos.y }}>
        <ContextMenuBody {...props} facts={facts} ui={ui} />
      </div>
    </>
  );
}

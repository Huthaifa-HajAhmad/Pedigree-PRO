import { ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, ChevronRight } from "lucide-react";
import { ICON_CLS, MENU_BTN, MENU_DISABLED_BTN } from "./menu-classes";
import type { MenuFacts, MenuUi } from "./types";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type AddHandler = (relationship: "child" | "sibling" | "partner" | "parents") => void;

/** Child and partner items. Both are unavailable for unknown-sex nodes and for SAB/pregnancy nodes. */
function ChildAndPartnerOptions({ ctxNode, facts, onAddContextNode, onClose }: { ctxNode: PedigreeNode; facts: MenuFacts; onAddContextNode: AddHandler; onClose: () => void }) {
  const { isEndpoint, isUnknown, hasPartner } = facts;
  return (
    <>
      {!isEndpoint && !isUnknown ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAddContextNode("child"); onClose(); }}>
          <ArrowDown className={ICON_CLS} /> Add Child <span className="ml-auto text-muted-foreground text-xs">C</span>
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN} title={isUnknown ? "Unknown sex nodes cannot parent children" : `${ctxNode.type}s cannot parent children`}>
          <ArrowDown className={ICON_CLS} /> Add Child <span className="ml-auto text-xs">N/A</span>
        </button>
      )}
      {!isEndpoint && !isUnknown ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAddContextNode("partner"); onClose(); }}>
          <ArrowRight className={ICON_CLS} /> {hasPartner ? "Add Another Partner" : "Add Partner"}
          <span className="ml-auto text-muted-foreground text-xs">R</span>
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN} title={isUnknown ? "Unknown sex nodes don't form couple links" : `${ctxNode.type}s don't form couple links`}>
          <ArrowRight className={ICON_CLS} /> Add Partner <span className="ml-auto text-xs">N/A</span>
        </button>
      )}
    </>
  );
}

/** Sibling and parents items. "Add Parents" is unavailable when the node already has parents or is an endpoint. */
function SiblingAndParentsOptions({ ctxNode, facts, onAddContextNode, onClose }: { ctxNode: PedigreeNode; facts: MenuFacts; onAddContextNode: AddHandler; onClose: () => void }) {
  const { isEndpoint, hasParents } = facts;
  return (
    <>
      <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAddContextNode("sibling"); onClose(); }}>
        <ArrowLeftRight className={ICON_CLS} /> Add Sibling
        {!hasParents && <span className="ml-1 text-xs text-muted-foreground">(no parents yet)</span>}
        <span className="ml-auto text-muted-foreground text-xs">B</span>
      </button>
      {!hasParents && !isEndpoint ? (
        <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onAddContextNode("parents"); onClose(); }}>
          <ArrowUp className={ICON_CLS} /> Add Parents
        </button>
      ) : (
        <button type="button" role="menuitem" aria-disabled className={MENU_DISABLED_BTN} title={hasParents ? "Already has parents" : `${ctxNode.type}s cannot have parents`}>
          <ArrowUp className={ICON_CLS} /> Add Parents <span className="ml-auto text-xs">N/A</span>
        </button>
      )}
    </>
  );
}

/** "Add Relatives" item and its flyout. */
export function AddRelativesItem({
  ctxNode,
  facts,
  ui,
  onAddContextNode,
  onClose,
}: {
  ctxNode: PedigreeNode;
  facts: MenuFacts;
  ui: MenuUi;
  onAddContextNode: AddHandler;
  onClose: () => void;
}) {
  const { hover, addFlyoutPos } = ui;
  const { addButtonRef, addFlyoutRef } = ui.refs;
  return (
    <div className="relative group">
      <button ref={addButtonRef} type="button" role="menuitem" className={MENU_BTN} onClick={() => { hover.setExpandAdd((v) => !v); hover.setExpandType(false); }} onMouseEnter={hover.handleAddEnter} onMouseLeave={hover.handleAddLeave} aria-haspopup="menu" aria-expanded={hover.expandAdd}>
        <ArrowDown className={ICON_CLS} />
        <span className="flex-1">Add Relatives</span>
        <ChevronRight className="w-3 h-3 text-muted-foreground" />
      </button>
      {hover.expandAdd && addFlyoutPos && (
        <div ref={addFlyoutRef} role="menu" className="fixed z-50 min-w-[180px] border border-border rounded-md shadow-xl bg-popover"
          style={{ left: addFlyoutPos.left, top: addFlyoutPos.top }}
          onMouseEnter={hover.cancelAddTimer}
          onMouseLeave={hover.handleAddLeave}>
          <ChildAndPartnerOptions ctxNode={ctxNode} facts={facts} onAddContextNode={onAddContextNode} onClose={onClose} />
          <SiblingAndParentsOptions ctxNode={ctxNode} facts={facts} onAddContextNode={onAddContextNode} onClose={onClose} />
        </div>
      )}
    </div>
  );
}

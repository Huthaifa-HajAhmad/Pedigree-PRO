import { Palette, Trash2 } from "lucide-react";
import { AddRelativesItem } from "./AddRelativesItem";
import { AlignItems } from "./AlignItems";
import { ConnectItems } from "./ConnectItems";
import { ContextMenuHeader } from "./ContextMenuHeader";
import { MenuSeparator } from "./MenuParts";
import { SetTypeItem } from "./SetTypeItem";
import { StatusItems } from "./StatusItems";
import { TwinItems } from "./TwinItems";
import { ICON_CLS, MENU_BTN, MENU_DANGER_BTN } from "./menu-classes";
import type { ContextMenuProps, MenuFacts, MenuUi } from "./types";

export type ContextMenuBodyProps = ContextMenuProps & { facts: MenuFacts; ui: MenuUi };

/** The items inside the menu, in their on-screen order. */
export function ContextMenuBody(props: ContextMenuBodyProps) {
  const {
    ctxNode, facts, ui, onClose, selectedIds,
    onSetNodeType, onOpenColorPicker, onDeleteSelected, onAlignSelected,
    onAddContextNode, onToggleNodeProp, onSetLinkMode,
  } = props;
  return (
    <div ref={ui.refs.contentRef}>
      <ContextMenuHeader ctxNode={ctxNode} isMultiSelect={facts.isMultiSelect} selectedCount={selectedIds?.size} contextSummary={facts.contextSummary} />

      <SetTypeItem ctxNode={ctxNode} facts={facts} ui={ui} onPickType={(type) => { onSetNodeType(ctxNode.id, type); onClose(); }} />

      {/* Set Color — opens standalone picker near node */}
      <button type="button" role="menuitem" className={MENU_BTN} onClick={() => { onClose(); onOpenColorPicker(ctxNode.id); }}>
        <Palette className={ICON_CLS} />
        <span className="flex-1">{facts.isMultiSelect ? "Set Color for Selected" : "Set Color"}</span>
        {ctxNode.color && <span className="w-3 h-3 rounded-full border border-border/50 flex-shrink-0" style={{ background: ctxNode.color }} />}
      </button>

      {!facts.isMultiSelect && (
        <AddRelativesItem ctxNode={ctxNode} facts={facts} ui={ui} onAddContextNode={onAddContextNode} onClose={onClose} />
      )}

      <MenuSeparator />

      <StatusItems ctxNode={ctxNode} facts={facts} onToggleNodeProp={onToggleNodeProp} onClose={onClose} />

      {!facts.isMultiSelect && (
        <ConnectItems ctxNode={ctxNode} facts={facts} onSetLinkMode={onSetLinkMode} onClose={onClose} />
      )}

      {facts.isMultiSelect && onAlignSelected && (
        <AlignItems onAlignSelected={onAlignSelected} onClose={onClose} />
      )}

      <TwinItems {...props} />

      <MenuSeparator />

      {/* Danger */}
      <button type="button" role="menuitem" className={MENU_DANGER_BTN} onClick={() => { onClose(); onDeleteSelected(); }}>
        <Trash2 className={`${ICON_CLS} text-red-400`} />
        {facts.isMultiSelect ? "Delete Selected" : "Delete"}
      </button>
    </div>
  );
}

import type { KeyboardEvent } from "react";
import type { TabDragState } from "./use-tab-drag";
import type { TabRenameState } from "./use-tab-rename";
import type { SaveStatus, TabEntry, TabMenuState } from "./types";
import { TabCloseButton } from "./TabCloseButton";
import { TabTitle } from "./TabTitle";

interface TabItemProps {
  tab: TabEntry;
  index: number;
  currentId: number;
  tabCount: number;
  saveStatus: SaveStatus;
  draggable: boolean;
  rename: TabRenameState;
  drag: TabDragState;
  onNavigate: (path: string) => void;
  onCloseTab: (tabId: number) => void;
  onContextMenu: (menu: TabMenuState) => void;
}

/** The tab's class names: the base look, plus the drop-target, dragged and active states. */
function tabClassName(isDropTarget: boolean, isDragged: boolean, isActive: boolean): string {
  return `
                  group relative flex items-center h-10 gap-1.5 px-4 pr-3 flex-shrink-0 cursor-pointer
                  transition-all duration-150 outline-none select-none
                  focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary/60
                  ${isDropTarget ? "border-l-2 border-l-primary" : ""}
                  ${isDragged ? "opacity-40" : ""}
                  ${isActive ? "skeuo-tab-active" : "skeuo-tab-inactive"}
                `;
}

/** One tab in the rail: its name, close button, unsaved dot and drag-and-drop behaviour. */
export function TabItem({
  tab, index, currentId, tabCount, saveStatus, draggable, rename, drag, onNavigate, onCloseTab, onContextMenu,
}: TabItemProps) {
  const isActive = tab.id === currentId;
  const isRenaming = rename.renamingId === tab.id;
  const isDropTarget = drag.dropIndex === index;
  const showUnsavedDot = !isRenaming && isActive && saveStatus === "idle" && tabCount > 1;

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && !isActive) onNavigate(`/pedigrees/${tab.id}`);
    if (e.key === "Delete" || (e.key === "w" && (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      onCloseTab(tab.id);
    }
  };

  return (
    <div
      role="tab"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      draggable={draggable && !isRenaming}
      {...drag.dragProps(index, tab.id)}
      onClick={() => {
        if (!isActive && !isRenaming) onNavigate(`/pedigrees/${tab.id}`);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        rename.start(tab);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu({ x: e.clientX, y: e.clientY, tab });
      }}
      onKeyDown={handleKeyDown}
      className={tabClassName(isDropTarget, drag.draggingId === tab.id, isActive)}
    >
      {/* Unsaved indicator dot */}
      {showUnsavedDot && (
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 opacity-70" style={{ background: "hsl(var(--primary))" }} />
      )}
      <TabTitle tab={tab} isRenaming={isRenaming} rename={rename} />
      <TabCloseButton tab={tab} isActive={isActive} onClose={() => onCloseTab(tab.id)} />
    </div>
  );
}

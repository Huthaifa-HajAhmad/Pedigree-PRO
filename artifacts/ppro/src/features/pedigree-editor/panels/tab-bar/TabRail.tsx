import { ChevronDown, Plus } from "lucide-react";
import type { TabDragState } from "./use-tab-drag";
import type { TabRenameState } from "./use-tab-rename";
import type { useTabScroll } from "./use-tab-scroll";
import type { SaveStatus, TabEntry, TabMenuState } from "./types";
import { TabItem } from "./TabItem";

interface TabRailProps {
  tabs: TabEntry[];
  currentId: number;
  saveStatus: SaveStatus;
  hasReorder: boolean;
  rename: TabRenameState;
  drag: TabDragState;
  scroll: ReturnType<typeof useTabScroll>;
  onNavigate: (path: string) => void;
  onCloseTab: (tabId: number) => void;
  onContextMenu: (menu: TabMenuState) => void;
  onCreatePedigree?: () => void;
  onToggleTabPicker: () => void;
}

/** The scrolling row of tabs, followed by the "new pedigree" and "switch pedigree" buttons. */
export function TabRail({
  tabs, currentId, saveStatus, hasReorder, rename, drag, scroll,
  onNavigate, onCloseTab, onContextMenu, onCreatePedigree, onToggleTabPicker,
}: TabRailProps) {
  return (
    <div className="relative flex-1 min-w-0 overflow-visible">
      {/* Left fade */}
      {scroll.canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 w-6 z-10 pointer-events-none" style={{ background: "linear-gradient(to right, rgba(0,0,0,0.05), transparent)" }} />
      )}

      <div
        ref={scroll.scrollContainerRef}
        className="flex items-end h-[calc(100%+2px)] overflow-x-auto overflow-y-hidden gap-1.5 pl-4 pr-1 pb-[2px] z-10"
        role="tablist"
        aria-label="Open pedigrees"
      >
        {tabs.map((tab, index) => (
          <TabItem
            key={tab.id}
            tab={tab}
            index={index}
            currentId={currentId}
            tabCount={tabs.length}
            saveStatus={saveStatus}
            draggable={hasReorder}
            rename={rename}
            drag={drag}
            onNavigate={onNavigate}
            onCloseTab={onCloseTab}
            onContextMenu={onContextMenu}
          />
        ))}

        <AddTabButton onClick={onCreatePedigree || onToggleTabPicker} />

        {tabs.length > 0 && <TabPickerButton onClick={onToggleTabPicker} />}
      </div>

      {/* Right fade */}
      {scroll.canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 w-6 z-10 pointer-events-none" style={{ background: "linear-gradient(to left, rgba(0,0,0,0.05), transparent)" }} />
      )}
    </div>
  );
}

/** The "+" button inside the rail, for starting a new pedigree. */
function AddTabButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="New pedigree"
      aria-label="Create new pedigree"
      className="flex items-center justify-center w-8 h-9 mb-0.5 rounded-full flex-shrink-0 text-gray-700/50 hover:text-gray-900 hover:bg-black/5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60"
    >
      <Plus className="w-4 h-4" />
    </button>
  );
}

/** The chevron button inside the rail that opens the list of pedigrees. */
function TabPickerButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-tab-picker-trigger
      onClick={onClick}
      title="Switch pedigree"
      aria-label="Switch pedigree"
      className="flex items-center justify-center w-7 h-9 mb-0.5 rounded-full flex-shrink-0 text-gray-700/40 hover:text-gray-900 hover:bg-black/5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60"
    >
      <ChevronDown className="w-3.5 h-3.5" />
    </button>
  );
}

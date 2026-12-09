import { useState } from "react";
import { SaveStatusBadge } from "@/features/pedigree-editor/panels/tab-bar/SaveStatusBadge";
import { TabBarPopups } from "@/features/pedigree-editor/panels/tab-bar/TabBarPopups";
import { TabRail } from "@/features/pedigree-editor/panels/tab-bar/TabRail";
import type { SaveStatus, TabEntry, TabMenuState } from "@/features/pedigree-editor/panels/tab-bar/types";
import { useTabDrag } from "@/features/pedigree-editor/panels/tab-bar/use-tab-drag";
import { useTabRename } from "@/features/pedigree-editor/panels/tab-bar/use-tab-rename";
import { useTabScroll } from "@/features/pedigree-editor/panels/tab-bar/use-tab-scroll";

interface TabBarProps {
  tabs: TabEntry[];
  currentId: number;
  showTabPicker: boolean;
  onToggleTabPicker: () => void;
  onCloseTabPicker: () => void;
  onCloseTab: (tabId: number) => void;
  onRenameTab: (tabId: number, newTitle: string) => void;
  onNavigate: (path: string) => void;
  onOpenTab: (id: number, title: string) => void;
  onReorderTab?: (fromIndex: number, toIndex: number) => void;
  onDeletePedigree: (tabId: number, tabTitle: string) => void;
  onCreatePedigree?: () => void;
  saveStatus?: SaveStatus;
}

export function TabBar({
  tabs, currentId, showTabPicker, onToggleTabPicker, onCloseTabPicker, onCloseTab,
  onRenameTab, onNavigate, onOpenTab, onReorderTab, onDeletePedigree, onCreatePedigree,
  saveStatus = "idle",
}: TabBarProps) {
  const rename = useTabRename(onRenameTab);
  const drag = useTabDrag(onReorderTab);
  const scroll = useTabScroll(tabs);
  const [tabCtxMenu, setTabCtxMenu] = useState<TabMenuState | null>(null);

  return (
    <div
      className="tabs-bar relative flex items-stretch h-12 flex-shrink-0 overflow-visible"
      style={{ background: "transparent" }}
    >
      <TabRail
        tabs={tabs} currentId={currentId} saveStatus={saveStatus}
        hasReorder={!!onReorderTab} rename={rename} drag={drag} scroll={scroll}
        onNavigate={onNavigate} onCloseTab={onCloseTab} onContextMenu={setTabCtxMenu}
        onCreatePedigree={onCreatePedigree} onToggleTabPicker={onToggleTabPicker}
      />

      <SaveStatusBadge saveStatus={saveStatus} />

      <TabBarPopups
        showTabPicker={showTabPicker} tabs={tabs} currentId={currentId}
        onCloseTabPicker={onCloseTabPicker} onOpenTab={onOpenTab}
        menu={tabCtxMenu} setMenu={setTabCtxMenu} rename={rename} onDeletePedigree={onDeletePedigree}
      />
    </div>
  );
}

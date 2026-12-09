import { TabPickerPopover } from "@/features/pedigree-editor/panels/TabPickerPopover";
import { TabContextMenu } from "@/features/pedigree-editor/panels/tab-bar/TabContextMenu";
import type { TabEntry, TabMenuState } from "@/features/pedigree-editor/panels/tab-bar/types";
import type { TabRenameState } from "@/features/pedigree-editor/panels/tab-bar/use-tab-rename";

/** The tab picker list and the right-click menu for a tab. Each one shows only while it is open. */
export function TabBarPopups({
  showTabPicker, tabs, currentId, onCloseTabPicker, onOpenTab,
  menu, setMenu, rename, onDeletePedigree,
}: {
  showTabPicker: boolean;
  tabs: TabEntry[];
  currentId: number;
  onCloseTabPicker: () => void;
  onOpenTab: (id: number, title: string) => void;
  menu: TabMenuState | null;
  setMenu: (menu: TabMenuState | null) => void;
  rename: TabRenameState;
  onDeletePedigree: (tabId: number, tabTitle: string) => void;
}) {
  return (
    <>
      {showTabPicker && (
        <TabPickerPopover
          currentId={currentId}
          openTabIds={new Set(tabs.map((t) => t.id))}
          onClose={onCloseTabPicker}
          onOpen={(pid, title) => {
            onOpenTab(pid, title);
          }}
        />
      )}

      {menu && (
        <TabContextMenu
          menu={menu}
          onDismiss={() => setMenu(null)}
          onRename={(tab) => {
            rename.start(tab);
            setMenu(null);
          }}
          onDelete={(tab) => {
            onDeletePedigree(tab.id, tab.title);
            setMenu(null);
          }}
        />
      )}
    </>
  );
}

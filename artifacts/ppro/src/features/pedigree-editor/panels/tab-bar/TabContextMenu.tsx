import { Pencil, Trash2 } from "lucide-react";
import type { TabEntry, TabMenuState } from "./types";

/** Right-click menu for a tab: rename it or delete it. Clicking anywhere else closes it. */
export function TabContextMenu({
  menu, onDismiss, onRename, onDelete,
}: {
  menu: TabMenuState;
  onDismiss: () => void;
  onRename: (tab: TabEntry) => void;
  onDelete: (tab: TabEntry) => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onDismiss} onContextMenu={(e) => { e.preventDefault(); onDismiss(); }} />
      <div
        className="fixed z-50 min-w-[160px] border border-border rounded-md shadow-xl py-1"
        style={{ background: "hsl(var(--popover))", left: menu.x, top: menu.y }}
      >
        <button type="button"
          className="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors flex items-center gap-2"
          onClick={() => onRename(menu.tab)}>
          <Pencil className="w-3 h-3" /> Rename
        </button>
        <button type="button"
          className="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors flex items-center gap-2 text-red-400 hover:text-red-300"
          onClick={() => onDelete(menu.tab)}>
          <Trash2 className="w-3 h-3" /> Delete Pedigree
        </button>
      </div>
    </>
  );
}

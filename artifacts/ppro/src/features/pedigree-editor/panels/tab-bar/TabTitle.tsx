import type { TabRenameState } from "./use-tab-rename";
import type { TabEntry } from "./types";

/** The tab's name, or the text box used to rename it. */
export function TabTitle({ tab, isRenaming, rename }: { tab: TabEntry; isRenaming: boolean; rename: TabRenameState }) {
  if (!isRenaming) {
    return (
      <span className="text-sm font-semibold leading-5 truncate max-w-[140px] tracking-wide">
        {tab.title}
      </span>
    );
  }
  return (
    <input
      ref={rename.renameInputRef}
      type="text"
      value={rename.renameValue}
      onChange={(e) => rename.setRenameValue(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") rename.commit();
        if (e.key === "Escape") rename.cancel();
      }}
      onBlur={rename.commit}
      onClick={(e) => e.stopPropagation()}
      className="text-xs leading-5 bg-white border border-gray-300 rounded px-2 py-0.5 outline-none focus:border-gray-400 text-gray-800 w-[120px]"
      autoFocus
    />
  );
}

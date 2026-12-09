import { useRef, useState } from "react";
import type { TabEntry } from "./types";

/** Inline rename state. Only one tab can be renamed at a time. */
export function useTabRename(onRenameTab: (tabId: number, newTitle: string) => void) {
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);

  const start = (tab: TabEntry) => {
    setRenamingId(tab.id);
    setRenameValue(tab.title);
    setTimeout(() => renameInputRef.current?.select(), 0);
  };

  // Saves the new title when it is not blank, then leaves rename mode.
  const commit = () => {
    if (renamingId !== null && renameValue.trim()) {
      onRenameTab(renamingId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const cancel = () => {
    setRenamingId(null);
    setRenameValue("");
  };

  return { renamingId, renameValue, setRenameValue, renameInputRef, start, commit, cancel };
}

export type TabRenameState = ReturnType<typeof useTabRename>;

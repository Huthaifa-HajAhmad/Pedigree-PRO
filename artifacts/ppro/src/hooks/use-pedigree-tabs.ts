import { useState, useEffect, useCallback, useRef } from "react";
import { safeGetItem, safeSetItem, safeRemoveItem } from "@/lib/safe-local-storage";

export interface PedigreeTab {
  id: number;
  title: string;
}

/**
 * Compute the next route after closing a tab, or `null` if the active route should stay unchanged.
 */
export function resolveNextLocationAfterCloseTab(
  tabs: ReadonlyArray<PedigreeTab>,
  closedId: number,
  currentId: number,
): string | null {
  if (closedId !== currentId) {
    return null;
  }
  const closedIdx = tabs.findIndex((t) => t.id === closedId);
  const remaining = tabs.filter((t) => t.id !== closedId);
  if (remaining.length === 0) {
    return "/pedigrees";
  }
  const nextIdx = closedIdx === -1 ? 0 : Math.min(closedIdx, remaining.length - 1);
  const nextTab = remaining[nextIdx];
  return nextTab ? `/pedigrees/${nextTab.id}` : "/pedigrees";
}

const TABS_KEY = "ppro_open_tabs";
const CLOSED_TABS_KEY = "ppro_closed_tabs";
const LEGACY_TABS_KEY = "pedigree-pro_open_tabs";
const MAX_TABS = 8;
const TABS_CHANGE_EVENT = "ppro-tabs-change";

function readClosedTabIds(): Set<number> {
  try {
    const raw = safeGetItem(CLOSED_TABS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id): id is number => typeof id === "number"));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function writeClosedTabIds(ids: Set<number>): void {
  if (ids.size === 0) {
    safeRemoveItem(CLOSED_TABS_KEY);
    return;
  }
  safeSetItem(CLOSED_TABS_KEY, JSON.stringify(Array.from(ids)));
}

function migrateTabsKey(): void {
  const legacy = safeGetItem(LEGACY_TABS_KEY);
  if (legacy) {
    safeSetItem(TABS_KEY, legacy);
    safeRemoveItem(LEGACY_TABS_KEY);
  }
}

function readTabs(): PedigreeTab[] {
  try {
    const raw = safeGetItem(TABS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((t): t is PedigreeTab => typeof t?.id === "number" && typeof t?.title === "string");
    }
    return [];
  } catch {
    return [];
  }
}

function writeTabs(tabs: PedigreeTab[]): void {
  if (safeSetItem(TABS_KEY, JSON.stringify(tabs))) {
    try {
      window.dispatchEvent(new CustomEvent(TABS_CHANGE_EVENT, { detail: tabs }));
    } catch {}
  }
}

export function usePedigreeTabs() {
  const [tabs, setTabs] = useState<PedigreeTab[]>(() => {
    migrateTabsKey();
    return readTabs();
  });
  const tabsRef = useRef<PedigreeTab[]>(tabs);
  tabsRef.current = tabs;

  useEffect(() => {
    const storageHandler = (e: StorageEvent) => {
      if (e.key === TABS_KEY) {
        const next = readTabs();
        tabsRef.current = next;
        setTabs(next);
      }
    };
    const customHandler = (e: Event) => {
      const detail = (e as CustomEvent<PedigreeTab[]>).detail;
      if (detail) {
        tabsRef.current = detail;
        setTabs(detail);
      }
    };
    window.addEventListener("storage", storageHandler);
    window.addEventListener(TABS_CHANGE_EVENT, customHandler);
    return () => {
      window.removeEventListener("storage", storageHandler);
      window.removeEventListener(TABS_CHANGE_EVENT, customHandler);
    };
  }, []);

  const commitTabs = useCallback((updated: PedigreeTab[]) => {
    tabsRef.current = updated;
    setTabs(updated);
    writeTabs(updated);
  }, []);

  const openTab = useCallback(
    (id: number, title: string) => {
      const closed = readClosedTabIds();
      if (closed.delete(id)) {
        writeClosedTabIds(closed);
      }
      const prev = tabsRef.current;
      const exists = prev.find((t) => t.id === id);
      if (exists) {
        if (exists.title === title) return;
        commitTabs(prev.map((t) => (t.id === id ? { ...t, title } : t)));
        return;
      }
      commitTabs([...prev, { id, title }].slice(-MAX_TABS));
    },
    [commitTabs],
  );

  const closeTab = useCallback(
    (id: number) => {
      const closed = readClosedTabIds();
      closed.add(id);
      writeClosedTabIds(closed);
      commitTabs(tabsRef.current.filter((t) => t.id !== id));
    },
    [commitTabs],
  );

  const closeOtherTabs = useCallback(
    (keepId: number) => {
      const prev = tabsRef.current;
      if (!prev.some((t) => t.id === keepId)) return;
      const closed = readClosedTabIds();
      for (const t of prev) {
        if (t.id !== keepId) closed.add(t.id);
      }
      closed.delete(keepId);
      writeClosedTabIds(closed);
      commitTabs(prev.filter((t) => t.id === keepId));
    },
    [commitTabs],
  );

  const reorderTabs = useCallback(
    (fromIndex: number, toIndex: number) => {
      const prev = tabsRef.current;
      const moved = prev[fromIndex];
      if (!moved) return;
      const without = prev.filter((_, i) => i !== fromIndex);
      const insertAt = Math.min(toIndex, without.length);
      commitTabs([...without.slice(0, insertAt), moved, ...without.slice(insertAt)]);
    },
    [commitTabs],
  );

  const pruneStaleTabs = useCallback(
    (validIds: Set<number>) => {
      const prev = tabsRef.current;
      const pruned = prev.filter((t) => validIds.has(t.id));
      if (pruned.length !== prev.length) {
        commitTabs(pruned);
      }
    },
    [commitTabs],
  );

  const renameTab = useCallback(
    (id: number, title: string) => {
      commitTabs(tabsRef.current.map((t) => (t.id === id ? { ...t, title } : t)));
    },
    [commitTabs],
  );

  const syncWithPedigrees = useCallback(
    (pedigrees: Array<{ id: number; title: string }>) => {
      if (!pedigrees || pedigrees.length === 0) return;
      const validMap = new Map(pedigrees.map((p) => [p.id, p.title]));
      const closedIds = readClosedTabIds();
      let closedPruned = false;
      for (const cid of closedIds) {
        if (!validMap.has(cid)) {
          closedIds.delete(cid);
          closedPruned = true;
        }
      }
      if (closedPruned) writeClosedTabIds(closedIds);

      const prev = tabsRef.current;
      const updated: PedigreeTab[] = prev
        .filter((t) => validMap.has(t.id))
        .map((t) => {
          const freshTitle = validMap.get(t.id);
          return freshTitle && freshTitle !== t.title ? { ...t, title: freshTitle } : t;
        });

      const existingIds = new Set(updated.map((t) => t.id));
      for (const p of pedigrees) {
        if (updated.length >= MAX_TABS) break;
        if (!existingIds.has(p.id) && !closedIds.has(p.id)) {
          updated.push({ id: p.id, title: p.title });
          existingIds.add(p.id);
        }
      }

      const isSame =
        updated.length === prev.length && updated.every((t, i) => prev[i]?.id === t.id && prev[i]?.title === t.title);
      if (isSame) return;

      commitTabs(updated);
    },
    [commitTabs],
  );

  return { tabs, openTab, closeTab, closeOtherTabs, reorderTabs, pruneStaleTabs, renameTab, syncWithPedigrees };
}

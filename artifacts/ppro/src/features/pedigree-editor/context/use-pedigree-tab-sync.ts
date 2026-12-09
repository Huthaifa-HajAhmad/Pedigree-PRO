import { useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import type { EditorData } from "./use-editor-data";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";

/** Keeps the open pedigree tabs in step with the pedigree list and the current pedigree. */
export function usePedigreeTabSync(pedigree: EditorData["pedigree"], allPedigrees: EditorData["allPedigrees"]) {
  const setLocation = useLocation()[1];
  const { tabs, openTab, closeTab, reorderTabs, renameTab: renameTabLocal, syncWithPedigrees } = usePedigreeTabs();

  useEffect(() => {
    if (allPedigrees && allPedigrees.length > 0) {
      syncWithPedigrees(allPedigrees);
    }
  }, [allPedigrees, syncWithPedigrees]);

  useEffect(() => {
    if (pedigree?.id && pedigree?.title) {
      openTab(pedigree.id, pedigree.title);
    }
  }, [pedigree?.id, pedigree?.title, openTab]);

  const tabItems = useMemo(() => tabs.map((t) => ({ id: t.id, title: t.title })), [tabs]);

  return { setLocation, tabs, tabItems, openTab, closeTab, reorderTabs, renameTabLocal };
}

import { queryKeys } from "@workspace/api-client-react";
import { useCallback } from "react";
import type { EditorData } from "./use-editor-data";
import { toast } from "@/hooks/use-toast";

interface TabActionDeps {
  tabs: { length: number };
  closeTab: (tabId: number) => void;
  setLocation: (path: string) => void;
  renameTabLocal: (tabId: number, newTitle: string) => void;
  updatePedigree: EditorData["updatePedigree"];
  deletePedigree: EditorData["deletePedigree"];
  queryClient: EditorData["queryClient"];
  openConfirm: (title: string, message: string, onConfirm: () => void, variant?: "default" | "destructive") => void;
}

/** Close, rename and delete actions for pedigree tabs. */
export function usePedigreeTabActions({
  tabs, closeTab, setLocation, renameTabLocal, updatePedigree, deletePedigree, queryClient, openConfirm,
}: TabActionDeps) {
  const handleCloseTab = useCallback(async (tid: number) => {
    closeTab(tid);
    if (tabs.length <= 1) {
      setLocation("/pedigrees");
    }
  }, [closeTab, tabs.length, setLocation]);

  const renameTab = useCallback((tabId: number, newTitle: string) => {
    renameTabLocal(tabId, newTitle);
    updatePedigree.mutate({ id: tabId, input: { title: newTitle } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: queryKeys.pedigree(tabId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      },
      onError: (err) => {
        console.error("Failed to rename pedigree on server:", err);
        toast({ title: "Failed to save title", description: "The title update could not be persisted.", variant: "destructive" });
      }
    });
  }, [renameTabLocal, updatePedigree, queryClient]);

  const handleDeletePedigree = useCallback((tabId: number, tabTitle: string) => {
    openConfirm("Delete Pedigree", `Delete "${tabTitle}"? This cannot be undone.`, () => {
      deletePedigree.mutate(tabId, {
        onSuccess: () => {
          handleCloseTab(tabId);
        },
      });
    }, "destructive");
  }, [openConfirm, deletePedigree, handleCloseTab]);

  return { handleCloseTab, renameTab, handleDeletePedigree };
}

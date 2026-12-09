import { DialogContent } from "@/components/ui/dialog";
import type { useDraggable } from "@/hooks/use-draggable";
import { HelpContent } from "./HelpContent";
import { HelpSidebar } from "./HelpSidebar";
import type { TabId } from "./help-data";
import type { HelpSearchResults } from "./help-search";
import type { useShortcutTester } from "./use-shortcut-tester";

interface HelpDialogContentProps {
  position: { x: number; y: number };
  onPointerDown: ReturnType<typeof useDraggable>["onPointerDown"];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  tab: TabId;
  onTabChange: (tab: TabId) => void;
  tester: ReturnType<typeof useShortcutTester>;
  results: HelpSearchResults;
  onClose: () => void;
}

/** The help dialog window: the sidebar on the left and the tab content on the right. */
export function HelpDialogContent({
  position, onPointerDown, searchQuery, onSearchChange, tab, onTabChange, tester, results, onClose,
}: HelpDialogContentProps) {
  return (
    <DialogContent
      className="border border-slate-200 dark:border-slate-800 max-w-5xl p-0 gap-0 overflow-hidden bg-background/95 backdrop-blur-lg shadow-2xl flex flex-col md:flex-row h-[80vh] md:h-[580px] max-h-[90vh]"
      style={{
        left: `calc(50% + ${position.x}px)`,
        top: `calc(50% + ${position.y}px)`
      }}
    >
      <HelpSidebar onPointerDown={onPointerDown} searchQuery={searchQuery} onSearchChange={onSearchChange} tab={tab} onTabChange={onTabChange} tester={tester} />
      <HelpContent tab={tab} searchQuery={searchQuery} results={results} matchedAction={tester.matchedAction} onTabChange={onTabChange} onClose={onClose} />
    </DialogContent>
  );
}

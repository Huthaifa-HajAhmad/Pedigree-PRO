import { Search } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SHORTCUT = navigator.platform.startsWith("Mac") ? "⌘K" : "Ctrl K";

/** Looks like a search field, but opens the search dialog, where typing happens. */
export function SidebarSearch({ isRail, onOpen }: { isRail: boolean; onOpen: () => void }) {
  const button = (
    <button
      type="button"
      data-testid="sidebar-search"
      aria-label="Search pedigrees and patients"
      onClick={onOpen}
      className={`h-9 rounded-full border border-border bg-card text-[13px] text-muted-foreground flex items-center cursor-pointer hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        isRail ? "w-9 justify-center" : "w-full gap-2.5 pl-3 pr-1.5"
      }`}
    >
      <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
      {!isRail && (
        <>
          <span className="flex-1 text-left">Search</span>
          <kbd className="px-2 py-0.5 rounded-full bg-muted font-sans text-[11px] font-medium">{SHORTCUT}</kbd>
        </>
      )}
    </button>
  );

  if (!isRail) return <div className="shrink-0 px-3 pb-2">{button}</div>;
  return (
    <div className="shrink-0 flex justify-center pb-2">
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          Search ({SHORTCUT})
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

import type { MouseEvent, ReactNode } from "react";
import { Link2, GitBranch, GitMerge, MoreHorizontal } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import type { LinkMode } from "@/features/pedigree-editor/toolbar/groups/connect/use-connect-actions";

/** "Consanguinity" button: draws a line between two related people. */
export function ConsanguinityButton({ linkMode, onClick }: { linkMode: LinkMode; onClick: (e: MouseEvent) => void }) {
  return (
    <button
      type="button"
      data-testid="button-link-consanguinity"
      onClick={onClick}
      onMouseDown={(e) => e.stopPropagation()}
      title="Draw consanguinity link — select 2 opposite-gender nodes, or click then pick second node"
      aria-label="Draw consanguinity link"
      aria-pressed={linkMode === "consanguinity"}
      className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${linkMode === "consanguinity" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
    >
      <GitMerge className="w-5 h-5" />
      <span>Consanguinity</span>
    </button>
  );
}

/** "Twin" button and its menu for choosing identical (MZ) or fraternal (DZ) twins. */
export function TwinButton({ open, onOpenChange, twinSelectMode, candidateCount, onClick, onPick }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  twinSelectMode: boolean;
  candidateCount: number;
  onClick: (e: MouseEvent) => void;
  onPick: (type: "m" | "d") => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="button-twin"
          onClick={onClick}
          title={twinSelectMode ? `Twin select mode — ${candidateCount} nodes selected` : "Mark twins — select 2+ siblings or enter twin select mode"}
          aria-label="Mark twins"
          aria-pressed={twinSelectMode}
          className={`flex flex-col items-center gap-0.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${twinSelectMode || open ? "bg-amber-500/10 text-amber-500" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
        >
          <div className="relative w-6 h-6">
            <TwinIcon />
            {twinSelectMode && candidateCount > 0 && (
              <span className="absolute -top-1 -right-1.5 bg-amber-500 text-white text-[9px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5">
                {candidateCount}
              </span>
            )}
          </div>
          <span>Twin</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-48 p-0 bg-popover border border-border shadow-lg rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3 py-1.5 text-xs text-muted-foreground uppercase tracking-widest border-b border-border">Twin type</div>
        <button type="button" onClick={(e) => { e.stopPropagation(); onPick("m"); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs hover:bg-accent transition-colors text-left">
          <span className="font-medium">Identical twins (MZ)</span>
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onPick("d"); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs hover:bg-accent transition-colors text-left border-t border-border">
          <span className="font-medium">Fraternal twins (DZ)</span>
        </button>
      </PopoverContent>
    </Popover>
  );
}

/** The two-person icon on the Twin button. */
function TwinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7.8" cy="7.8" r="3.84" />
      <path d="M7.8 12 v5.4 M5.4 16.2 h4.8" />
      <circle cx="16.2" cy="7.8" r="3.84" />
      <path d="M16.2 12 v5.4 M13.8 16.2 h4.8" />
    </svg>
  );
}

/** One row in the "More connections" menu. Rows after the first get a top border. */
function ConnectionMenuButton({
  testId, onClick, active, icon, label, hint, divider,
}: {
  testId: string;
  onClick: (e: MouseEvent) => void;
  active: boolean;
  icon: ReactNode;
  label: string;
  hint: string;
  divider: boolean;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-accent transition-colors text-left ${divider ? "border-t border-border " : ""}${active ? "text-primary bg-primary/5" : ""}`}
    >
      {icon}
      <div><div className="font-medium">{label}</div><div className="text-xs text-muted-foreground">{hint}</div></div>
    </button>
  );
}

/** "More" button and its menu: the couple and parent-child link tools. */
export function MoreConnectionsButton({ open, onOpenChange, linkMode, onToggle, onCouple, onParentChild }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  linkMode: LinkMode;
  onToggle: (e: MouseEvent) => void;
  onCouple: (e: MouseEvent) => void;
  onParentChild: (e: MouseEvent) => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          title="More connection types"
          aria-label="More connection types"
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${open ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
        >
          <div className="w-5 h-5 flex items-center justify-center">
            <MoreHorizontal className="w-5 h-5" />
          </div>
          <span>More</span>
        </button>
      </PopoverTrigger>
      <MoreConnectionsMenu linkMode={linkMode} onCouple={onCouple} onParentChild={onParentChild} />
    </Popover>
  );
}

/** The popover menu under the More button: the Couple and Parent-Child link tools. */
function MoreConnectionsMenu({ linkMode, onCouple, onParentChild }: {
  linkMode: LinkMode;
  onCouple: (e: MouseEvent) => void;
  onParentChild: (e: MouseEvent) => void;
}) {
  return (
    <PopoverContent
      align="start"
      sideOffset={4}
      className="w-44 p-0 bg-popover border border-border shadow-lg rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
    >
      <div className="px-3 py-1.5 text-xs text-muted-foreground uppercase tracking-widest border-b border-border">More connections</div>
      <ConnectionMenuButton
        testId="button-link-couple"
        onClick={onCouple}
        active={linkMode === "couple"}
        icon={<Link2 className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
        label="Couple"
        hint="Click two nodes"
        divider={false}
      />
      <ConnectionMenuButton
        testId="button-link-child"
        onClick={onParentChild}
        active={linkMode === "parent-child"}
        icon={<GitBranch className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
        label="Parent-Child"
        hint="Click parent then child"
        divider
      />
    </PopoverContent>
  );
}

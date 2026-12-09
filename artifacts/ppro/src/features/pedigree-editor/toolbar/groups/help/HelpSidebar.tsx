import { LifeBuoy, Search } from "lucide-react";
import { TABS, type TabId } from "./help-data";
import type { useShortcutTester } from "./use-shortcut-tester";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { useDraggable } from "@/hooks/use-draggable";

type SidebarProps = {
  onPointerDown: ReturnType<typeof useDraggable>["onPointerDown"];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  tab: TabId;
  onTabChange: (tab: TabId) => void;
  tester: ReturnType<typeof useShortcutTester>;
};

/** Left column: the title, search box, category list and shortcut tester. */
export function HelpSidebar({ onPointerDown, searchQuery, onSearchChange, tab, onTabChange, tester }: SidebarProps) {
  return (
    <div className="w-full md:w-[280px] bg-slate-50/50 dark:bg-slate-950/40 p-5 flex flex-col justify-between border-r border-slate-200 dark:border-slate-800/60 shrink-0">
      <div className="space-y-6">
        <div onPointerDown={onPointerDown} className="cursor-move pt-2 -mt-2">
          <h3 className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "6s" }} /> Pedigree PRO
          </h3>
          <DialogTitle className="text-base font-bold text-slate-900 dark:text-white mt-1.5">
            Help Center
          </DialogTitle>
          <DialogDescription className="text-[11px] text-muted-foreground mt-0.5 leading-normal">
            Documentation, shortcuts, and sharing tutorials.
          </DialogDescription>
        </div>

        <HelpSearchBox value={searchQuery} onChange={onSearchChange} />
        <HelpNav tab={tab} onTabChange={onTabChange} />
      </div>

      <ShortcutTesterBox tester={tester} />
    </div>
  );
}

function HelpSearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <Input
        type="text"
        placeholder="Search help topics..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-8 h-8 text-xs bg-background border-border/80 focus-visible:ring-primary/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground text-xs"
        >
          Clear
        </button>
      )}
    </div>
  );
}

function HelpNav({ tab, onTabChange }: { tab: TabId; onTabChange: (tab: TabId) => void }) {
  return (
    <nav className="space-y-1" aria-label="Help categories">
      {TABS.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            aria-current={tab === t.id ? "true" : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold rounded-lg transition-all text-left ${
              tab === t.id
                ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function ShortcutTesterBox({ tester }: { tester: ReturnType<typeof useShortcutTester> }) {
  const { testKey, matchedAction, clear, handleKeyDown } = tester;
  return (
    <div className="bg-muted/40 p-3 rounded-lg border border-border/60 mt-4 space-y-1.5 shrink-0">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider">Interactive Shortcut Tester</span>
        {testKey && (
          <button
            type="button"
            onClick={clear}
            className="text-[9px] hover:underline text-muted-foreground"
          >
            Clear
          </button>
        )}
      </div>
      <Input
        type="text"
        placeholder="Press keys to test..."
        value={testKey}
        onKeyDown={handleKeyDown}
        onChange={() => {}}
        className="h-8 text-xs font-mono text-center bg-background border-border/80 focus-visible:ring-teal-500/30 focus-visible:border-teal-500/60"
      />
      {matchedAction ? (
        <div className="text-[10px] text-center text-teal-600 dark:text-teal-400 font-semibold animate-pulse leading-snug">
          Matched: <span className="underline">{matchedAction.desc}</span> ({matchedAction.key})
        </div>
      ) : testKey ? (
        <div className="text-[9px] text-center text-muted-foreground leading-snug">
          No action mapped to "{testKey}"
        </div>
      ) : (
        <div className="text-[9px] text-center text-muted-foreground/70 leading-snug">
          Press any key combo (e.g. M, F, Delete, Ctrl+Z)
        </div>
      )}
    </div>
  );
}

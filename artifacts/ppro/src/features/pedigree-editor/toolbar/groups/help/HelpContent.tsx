import { CollaborateTab, FeaturesTab, ManualTab, ShortcutsTab, TipsTab } from "./HelpTabs";
import { TAB_BLURBS, TABS, type TabId } from "./help-data";
import { tabHasMatches, tabsWithMatchesElsewhere, type HelpSearchResults } from "./help-search";
import type { ShortcutRow } from "./shortcut-tester";

type ContentProps = {
  tab: TabId;
  searchQuery: string;
  results: HelpSearchResults;
  matchedAction: ShortcutRow | null;
  onTabChange: (tab: TabId) => void;
  onClose: () => void;
};

/** Right column: the current tab's title, its body or a "no matches" message, and a Close button. */
export function HelpContent({ tab, searchQuery, results, matchedAction, onTabChange, onClose }: ContentProps) {
  const noLocalMatches = searchQuery !== "" && !tabHasMatches(results, tab);
  return (
    <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto bg-background">
      <div className="space-y-6">
        <div>
          <h4 className="text-sm font-bold text-foreground capitalize">
            {TABS.find((t) => t.id === tab)?.label ?? "Help Manual"}
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {TAB_BLURBS[tab]}
          </p>
        </div>

        <div className="space-y-4">
          {noLocalMatches ? (
            <NoMatches tab={tab} otherTabs={tabsWithMatchesElsewhere(results, tab)} onTabChange={onTabChange} />
          ) : (
            <TabBody tab={tab} results={results} matchedAction={matchedAction} />
          )}
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold rounded-lg border border-border hover:bg-accent transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function NoMatches({ tab, otherTabs, onTabChange }: { tab: TabId; otherTabs: TabId[]; onTabChange: (tab: TabId) => void }) {
  return (
    <div className="py-12 text-center space-y-4">
      <p className="text-xs text-muted-foreground">No matches found in <strong>{TABS.find((t) => t.id === tab)?.label}</strong>.</p>
      {otherTabs.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Matches found in other tabs:</p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {otherTabs.map((tId) => (
              <button
                key={tId}
                type="button"
                onClick={() => onTabChange(tId)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-teal-500/20 bg-teal-500/5 hover:bg-teal-500/10 text-teal-600 dark:text-teal-400 text-[10px] font-semibold transition-all shadow-sm"
              >
                {TABS.find((t) => t.id === tId)?.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-muted-foreground/70">No matches found anywhere in the help documents.</p>
      )}
    </div>
  );
}

function TabBody({ tab, results, matchedAction }: { tab: TabId; results: HelpSearchResults; matchedAction: ShortcutRow | null }) {
  switch (tab) {
    case "features":
      return <FeaturesTab features={results.features} />;
    case "shortcuts":
      return <ShortcutsTab sections={results.shortcuts} matchedAction={matchedAction} />;
    case "tips":
      return <TipsTab tips={results.tips} />;
    case "collaborate":
      return <CollaborateTab sections={results.collaborate} />;
    case "manual":
      return <ManualTab sections={results.manual} />;
  }
}

import {
  COLLABORATE_SECTIONS, FEATURE_HIGHLIGHTS, MANUAL_SECTIONS, SHORTCUTS, TABS, TIPS, type TabId,
} from "./help-data";

export type HelpSearchResults = {
  features: typeof FEATURE_HIGHLIGHTS;
  shortcuts: typeof SHORTCUTS;
  tips: typeof TIPS;
  collaborate: typeof COLLABORATE_SECTIONS;
  manual: typeof MANUAL_SECTIONS;
};

/** Keeps only the help entries whose text contains the query. Case is ignored. */
export function searchHelp(query: string): HelpSearchResults {
  const q = query.toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(q);
  return {
    features: FEATURE_HIGHLIGHTS.filter((f) => has(f.title) || has(f.desc) || (f.shortcut !== null && has(f.shortcut))),
    shortcuts: SHORTCUTS
      .map((sec) => ({ ...sec, rows: sec.rows.filter((r) => has(r.desc) || has(r.key)) }))
      .filter((sec) => sec.rows.length > 0),
    tips: TIPS.filter((t) => has(t.title) || has(t.body)),
    collaborate: COLLABORATE_SECTIONS.filter((sec) => has(sec.title) || sec.items.some((item) => has(item))),
    manual: MANUAL_SECTIONS
      .map((sec) => ({ ...sec, items: sec.items.filter((item) => has(item.term) || has(item.desc)) }))
      .filter((sec) => sec.items.length > 0),
  };
}

function matchCounts(results: HelpSearchResults): Record<TabId, number> {
  return {
    features: results.features.length,
    shortcuts: results.shortcuts.length,
    tips: results.tips.length,
    collaborate: results.collaborate.length,
    manual: results.manual.length,
  };
}

export function tabHasMatches(results: HelpSearchResults, tab: TabId): boolean {
  return matchCounts(results)[tab] > 0;
}

/** The tabs other than `current` that have matches, in tab order. Only meaningful while a search is active. */
export function tabsWithMatchesElsewhere(results: HelpSearchResults, current: TabId): TabId[] {
  const counts = matchCounts(results);
  return TABS.map((t) => t.id).filter((id) => id !== current && counts[id] > 0);
}

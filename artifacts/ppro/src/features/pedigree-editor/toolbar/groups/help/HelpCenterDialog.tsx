import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { ShortcutTester } from "./ShortcutTester";
import { filterHelpContent, TABS, type ShortcutRow, type TabId } from "./help-content";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface HelpCenterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tab shown on open and after closing (defaults to Features). */
  initialTab?: TabId;
}

const Kbd = ({ label }: { label: string }) => (
  <kbd className="inline-block text-[11px] font-mono bg-muted px-1.5 py-0.5 rounded border border-border leading-none text-foreground shrink-0">
    {label}
  </kbd>
);

export function HelpCenterDialog({ open, onOpenChange, initialTab = "features" }: HelpCenterDialogProps) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [testKey, setTestKey] = useState("");
  const [matchedAction, setMatchedAction] = useState<ShortcutRow | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setTab(initialTab);
      setSearchQuery("");
      setTestKey("");
      setMatchedAction(null);
    }
  };

  const filtered = useMemo(() => filterHelpContent(searchQuery), [searchQuery]);
  const activeTabDef = TABS.find((t) => t.id === tab) ?? TABS[0]!;
  const hasLocalMatches = filtered.tabsWithMatches.includes(tab);
  const otherTabsWithMatches = searchQuery.trim() ? filtered.tabsWithMatches.filter((tId) => tId !== tab) : [];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(36rem,calc(100dvh-2rem))]">
        {/* Left Sidebar */}
        <div className="w-full md:w-[256px] bg-sidebar border-b md:border-b-0 md:border-r border-border p-4 flex flex-col justify-between gap-4 shrink-0 overflow-y-auto">
          <div className="space-y-4">
            <div className="pr-8 md:pr-0">
              <DialogTitle>Help Center</DialogTitle>
              <DialogDescription className="mt-0.5">Shortcuts, clinical symbols, and sharing.</DialogDescription>
            </div>

            <div className="relative">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none"
                aria-hidden="true"
              />
              <Input
                type="text"
                placeholder="Search help…"
                aria-label="Search help topics"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && searchQuery) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearchQuery("");
                  }
                }}
                className="pl-8 pr-7 h-8 text-xs bg-background border-border focus-visible:ring-2 focus-visible:ring-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible" aria-label="Help categories">
              {TABS.map((t) => {
                const Icon = t.icon;
                const isActive = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`shrink-0 md:w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-xs transition-[background-color,color,border-color] duration-150 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isActive
                        ? "bg-card border border-border text-foreground font-medium"
                        : "border border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary" : ""}`} aria-hidden="true" />
                    <span className="whitespace-nowrap">{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden md:block">
            <ShortcutTester
              testKey={testKey}
              matchedAction={matchedAction}
              onResult={(nextKey, nextMatch) => {
                setTestKey(nextKey);
                setMatchedAction(nextMatch);
                if (nextMatch) {
                  setTab("shortcuts");
                }
              }}
              onClear={() => {
                setTestKey("");
                setMatchedAction(null);
              }}
            />
          </div>
        </div>

        {/* Right Content Pane */}
        <div className="min-h-0 flex-1 flex flex-col bg-card">
          <div className="shrink-0 border-b border-border px-6 py-4 pr-12">
            <h4 className="text-base font-semibold leading-snug tracking-tight text-foreground">
              {activeTabDef.label}
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">{activeTabDef.description}</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {searchQuery.trim() && !hasLocalMatches ? (
              <div className="py-12 text-center space-y-4">
                <p className="text-xs text-muted-foreground">
                  No matches in <span className="font-medium text-foreground">{activeTabDef.label}</span>.
                </p>
                {otherTabsWithMatches.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Matches in other sections:</p>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {otherTabsWithMatches.map((tId) => (
                        <button
                          key={tId}
                          type="button"
                          onClick={() => setTab(tId)}
                          className="inline-flex items-center px-3 py-1 rounded-full border border-border bg-muted/50 hover:bg-muted text-foreground text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {TABS.find((t) => t.id === tId)?.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No matching help topics found.</p>
                )}
              </div>
            ) : (
              <>
                {tab === "features" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filtered.features.map((feat) => {
                      const Icon = feat.icon;
                      return (
                        <div key={feat.title} className="flex gap-3 p-3.5 rounded-lg border border-border bg-card">
                          <div className="w-8 h-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-foreground/80">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold text-foreground">{feat.title}</span>
                              {feat.shortcut && <Kbd label={feat.shortcut} />}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">{feat.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {tab === "shortcuts" && (
                  <div className="space-y-4">
                    {filtered.shortcuts.map((section) => {
                      const IconComponent = section.icon;
                      return (
                        <div key={section.section} className="rounded-lg border border-border bg-card p-4 space-y-2.5">
                          <h5 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            <IconComponent className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            <span>{section.section}</span>
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {section.rows.map((row) => {
                              const isMatched =
                                matchedAction !== null && row.key.toLowerCase() === matchedAction.key.toLowerCase();
                              return (
                                <div
                                  key={row.key}
                                  className={`flex items-center justify-between gap-2 py-1.5 px-3 rounded-md border transition-colors ${
                                    isMatched
                                      ? "bg-primary/10 border-primary/40 text-foreground font-medium"
                                      : "border-border/70 bg-muted/30"
                                  }`}
                                >
                                  <span
                                    className={`text-xs truncate ${
                                      isMatched ? "text-foreground font-medium" : "text-muted-foreground"
                                    }`}
                                  >
                                    {row.desc}
                                  </span>
                                  <Kbd label={row.key} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {tab === "tips" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filtered.tips.map((tip) => (
                      <div key={tip.number} className="flex gap-3 p-3.5 rounded-lg border border-border bg-card">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-muted border border-border text-foreground text-xs font-semibold flex items-center justify-center mt-0.5 tabular-nums">
                          {tip.number}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-foreground mb-1">{tip.title}</p>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{tip.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "collaborate" && (
                  <div className="space-y-3">
                    {filtered.collaborate.map((section) => {
                      const SectionIcon = section.icon;
                      return (
                        <div key={section.title} className="flex gap-3.5 p-4 rounded-lg border border-border bg-card">
                          <div className="w-8 h-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-foreground/80">
                            <SectionIcon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground mb-1.5">{section.title}</p>
                            <ul className="space-y-1 list-disc pl-4 text-muted-foreground">
                              {section.items.map((item, i) => (
                                <li key={i} className="text-[11px] leading-relaxed">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {tab === "manual" && (
                  <div className="space-y-4">
                    {filtered.manual.map((section) => (
                      <div key={section.title} className="rounded-lg border border-border bg-card p-4 space-y-2.5">
                        <h5 className="text-xs font-semibold text-foreground">{section.title}</h5>
                        <div className="space-y-2">
                          {section.items.map((item) => (
                            <div
                              key={item.term}
                              className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-1.5 px-2.5 rounded-md border border-border/70 bg-muted/30"
                            >
                              <span className="text-xs font-medium text-foreground sm:w-44 shrink-0">{item.term}</span>
                              <span className="text-[11px] text-muted-foreground leading-relaxed">{item.desc}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

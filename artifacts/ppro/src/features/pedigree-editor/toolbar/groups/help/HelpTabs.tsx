import { Grid3x3, Keyboard, Search, Wand2 } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import type { HelpSearchResults } from "./help-search";
import type { ShortcutRow } from "./shortcut-tester";

const sectionIcons: Record<string, ElementType> = {
  Nodes: Grid3x3,
  Edit: Wand2,
  Canvas: Keyboard,
  Selection: Search,
};

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-block text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded border border-border leading-none">{children}</kbd>
  );
}

export function FeaturesTab({ features }: { features: HelpSearchResults["features"] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {features.map((feat) => {
        const Icon = feat.icon;
        return (
          <div key={feat.title} className="flex gap-3.5 p-3.5 rounded-xl border border-border/60 bg-card hover:bg-accent/40 transition-all shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Icon className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-foreground">{feat.title}</span>
                {feat.shortcut && <Kbd>{feat.shortcut}</Kbd>}
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{feat.desc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ShortcutsTab({ sections, matchedAction }: { sections: HelpSearchResults["shortcuts"]; matchedAction: ShortcutRow | null }) {
  return (
    <div className="space-y-4">
      {sections.map((section) => {
        const SectionIcon = sectionIcons[section.section] || Keyboard;
        return (
          <div key={section.section} className="rounded-xl border border-border/50 bg-card p-4 shadow-sm">
            <h5 className="text-[10px] uppercase tracking-wider text-teal-600 dark:text-teal-400 font-bold mb-2.5 flex items-center gap-1.5">
              <SectionIcon className="w-3.5 h-3.5" />
              <span>{section.section}</span>
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {section.rows.map((row) => {
                const isMatched = matchedAction !== null && row.key.toLowerCase() === matchedAction.key.toLowerCase();
                return (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between py-1.5 px-3 rounded-lg border transition-all duration-200 ${
                      isMatched
                        ? "bg-teal-500/15 border-teal-500/40 text-teal-600 dark:text-teal-400 font-bold scale-[1.02] shadow-sm animate-pulse"
                        : "border-border/30 bg-slate-50/25 dark:bg-slate-900/10 hover:bg-slate-100/50 dark:hover:bg-slate-800/50 hover:border-border/60"
                    }`}
                  >
                    <span className={`text-xs truncate ${isMatched ? "text-teal-600 dark:text-teal-400 font-bold" : "text-muted-foreground"}`}>
                      {row.desc}
                    </span>
                    <Kbd>{row.key}</Kbd>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ManualTab({ sections }: { sections: HelpSearchResults["manual"] }) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <div key={section.title} className="rounded-xl border border-border/50 bg-card p-4 shadow-sm">
          <h5 className="text-[10px] uppercase tracking-wider text-teal-600 dark:text-teal-400 font-bold mb-2.5">{section.title}</h5>
          <div className="space-y-2.5">
            {section.items.map((item, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-1.5 px-2.5 rounded-lg border border-border/40 bg-slate-50/20 dark:bg-slate-900/10">
                <span className="text-xs font-bold text-foreground sm:w-48 shrink-0">
                  {item.term}
                </span>
                <span className="text-[11px] text-muted-foreground leading-relaxed">
                  {item.desc}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TipsTab({ tips }: { tips: HelpSearchResults["tips"] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {tips.map((tip, i) => (
        <div key={i} className="flex gap-3 p-4 rounded-xl border border-border/60 bg-card shadow-sm">
          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center mt-0.5">
            {i + 1}
          </span>
          <div>
            <p className="text-xs font-bold text-foreground mb-1">{tip.title}</p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">{tip.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CollaborateTab({ sections }: { sections: HelpSearchResults["collaborate"] }) {
  return (
    <div className="space-y-4">
      {sections.map((section) => {
        const SectionIcon = section.icon;
        return (
          <div key={section.title} className="flex gap-4 p-4 rounded-xl border border-border/60 bg-card shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <SectionIcon className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground mb-1.5">{section.title}</p>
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
  );
}

// The settings sidebar: the list of sections, with arrow, Home and End key navigation.
import { Palette, Ruler, PanelTop, ShieldCheck } from "lucide-react";

export const SETTINGS_TABS = [
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "canvas", label: "Canvas", icon: Ruler },
  { id: "toolbar", label: "Toolbar", icon: PanelTop },
  { id: "security", label: "Security & Encryption", icon: ShieldCheck },
] as const;

export type SettingsTabId = (typeof SETTINGS_TABS)[number]["id"];

interface SettingsTabNavProps {
  activeTab: SettingsTabId;
  onSelect: (id: SettingsTabId) => void;
}

export function SettingsTabNav({ activeTab, onSelect }: SettingsTabNavProps) {
  // Arrow keys, Home and End move between the tabs, as screen-reader users expect.
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const current = SETTINGS_TABS.findIndex((t) => t.id === activeTab);
    const last = SETTINGS_TABS.length - 1;
    let next: number;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = current === last ? 0 : current + 1;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = current === 0 ? last : current - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    const nextTab = SETTINGS_TABS[next]!;
    onSelect(nextTab.id);
    document.getElementById(`settings-tab-${nextTab.id}`)?.focus();
  };

  return (
    <nav className="w-56 flex-shrink-0 border-r border-border p-3 flex flex-col" style={{ background: "hsl(var(--sidebar))" }}>
      <div className="px-3 py-2 mb-2">
        <h1 className="text-sm font-semibold">Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Customize your workspace</p>
      </div>
      <div role="tablist" aria-orientation="vertical" aria-label="Settings sections" onKeyDown={handleTabKeyDown}>
        {SETTINGS_TABS.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            id={`settings-tab-${id}`}
            role="tab"
            aria-selected={activeTab === id}
            aria-controls="settings-panel"
            tabIndex={activeTab === id ? 0 : -1}
            onClick={() => onSelect(id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
              activeTab === id
                ? "bg-primary/10 text-primary font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            }`}
          >
            <Icon className="w-3.5 h-3.5 flex-shrink-0" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}

// One selectable colour theme: a small colour preview, its name and a check mark when active.
import { Check } from "lucide-react";
import type { THEMES } from "@/lib/theme";

type ThemeOption = (typeof THEMES)[number];

interface ThemeCardProps {
  theme: ThemeOption;
  isActive: boolean;
  onSelect: () => void;
  onPreview: () => void;
  onPreviewEnd: () => void;
}

export function ThemeCard({ theme: t, isActive, onSelect, onPreview, onPreviewEnd }: ThemeCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isActive}
      onMouseEnter={onPreview}
      onMouseLeave={onPreviewEnd}
      className={`relative flex flex-col rounded-lg border transition-all text-left overflow-hidden ${
        isActive ? "border-primary ring-1 ring-primary/50" : "border-border hover:border-primary/40"
      }`}
    >
      <div
        className="h-14 w-full"
        style={{
          background: `linear-gradient(135deg, ${t.bg} 0%, ${t.bg} 60%, ${t.accent}22 100%)`,
        }}
      >
        <div className="flex items-center gap-1 p-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ background: t.accent, boxShadow: `0 0 4px ${t.accent}60` }}
          />
          <div className="flex gap-0.5">
            {[t.accent, t.fg, `${t.fg}44`].map((c, i) => (
              <div key={i} className="w-2 h-2 rounded-sm" style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>
      <div className="px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium">{t.name}</span>
          {isActive && <Check className="w-3 h-3 text-primary" />}
        </div>
        <span className="text-[10px] text-muted-foreground">{t.desc}</span>
      </div>
    </button>
  );
}

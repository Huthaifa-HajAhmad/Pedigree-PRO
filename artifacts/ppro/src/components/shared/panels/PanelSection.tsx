import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

interface PanelSectionProps {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  actions?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
}

export function PanelSection({ title, icon, defaultOpen = true, actions, badge, children }: PanelSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-border/70 rounded-xl overflow-hidden bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-2 px-3 py-2 text-left bg-muted/30 hover:bg-muted/50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring ${
          open ? "border-b border-border/60" : ""
        }`}
      >
        {icon && <span className="flex-shrink-0 text-muted-foreground/85">{icon}</span>}
        <span className="text-[11px] font-semibold text-foreground/90 uppercase tracking-[0.06em] flex-1 truncate">
          {title}
        </span>
        {badge && <span className="flex items-center flex-shrink-0">{badge}</span>}
        {actions && (
          <div onClick={(e) => e.stopPropagation()} className="flex items-center flex-shrink-0">
            {actions}
          </div>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted-foreground/80 transition-transform duration-150 ease-out flex-shrink-0 ${
            open ? "" : "-rotate-90"
          }`}
        />
      </button>
      {open && <div className="p-3 space-y-3 bg-card text-foreground">{children}</div>}
    </div>
  );
}

import { X } from "lucide-react";
import type { ReactNode } from "react";

interface PanelShellProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  onClose?: () => void;
  actions?: ReactNode;
  width?: string;
  children: ReactNode;
  disableScroll?: boolean;
}

export function PanelShell({
  title,
  subtitle,
  icon,
  onClose,
  actions,
  width = "w-72",
  children,
  disableScroll = false,
}: PanelShellProps) {
  return (
    <div
      className={`${width} h-full border-l border-sidebar-border/80 bg-sidebar text-sidebar-foreground flex flex-col flex-shrink-0 overflow-hidden shadow-[-6px_0_18px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.04)]`}
    >
      <div className="px-3.5 py-2.5 border-b border-sidebar-border/80 bg-sidebar/95 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="w-6 h-6 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center flex-shrink-0 text-muted-foreground">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex items-baseline gap-1.5">
            <span className="text-xs font-semibold tracking-tight text-foreground truncate">{title}</span>
            {subtitle && (
              <span className="text-[10px] font-medium text-muted-foreground bg-muted/60 border border-border/50 px-1.5 py-0.5 rounded-md shrink-0 leading-none">
                {subtitle}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {actions}
          {onClose && (
            <button
              type="button"
              aria-label={`Close ${title}`}
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground p-1 hover:bg-accent rounded-md transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <div
        className={`flex-1 p-3 ${disableScroll ? "overflow-hidden flex flex-col min-h-0" : "overflow-y-auto space-y-3"}`}
      >
        {children}
      </div>
    </div>
  );
}

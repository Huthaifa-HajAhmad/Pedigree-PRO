import { Dna, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { OpenCharts } from "@/components/shell/OpenCharts";
import { ProfileDock } from "@/components/shell/ProfileDock";
import { SidebarNav } from "@/components/shell/SidebarNav";
import { SidebarSearch } from "@/components/shell/SidebarSearch";
import { SidebarStatus } from "@/components/shell/SidebarStatus";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface AppSidebarProps {
  location: string;
  isMobile: boolean;
  mobileOpen: boolean;
  collapsed: boolean;
  isOnline: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigate: (href: string) => void;
  onOpenSearch: () => void;
}

const SIDEBAR_NAV_ID = "primary-sidebar-nav";

export function AppSidebar({
  location,
  isMobile,
  mobileOpen,
  collapsed,
  isOnline,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  onOpenSearch,
}: AppSidebarProps) {
  const isRail = !isMobile && collapsed;
  const isHiddenDrawer = isMobile && !mobileOpen;
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isMobile && mobileOpen) {
      requestAnimationFrame(() => mobileCloseRef.current?.focus());
    }
  }, [isMobile, mobileOpen]);

  const collapseToggle = (
    <button
      type="button"
      data-testid="sidebar-toggle"
      aria-expanded={!isRail}
      aria-controls={SIDEBAR_NAV_ID}
      aria-label={isRail ? "Expand sidebar" : "Collapse sidebar"}
      onClick={onToggleCollapse}
      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer"
    >
      {isRail ? (
        <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
      ) : (
        <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );

  return (
    <aside
      aria-label="Workspace sidebar"
      inert={isHiddenDrawer ? true : undefined}
      className={`shrink-0 flex h-full min-h-0 flex-col bg-sidebar transition-[width,transform] duration-150 ${
        isMobile
          ? `fixed inset-y-0 left-0 z-50 w-60 border-r border-sidebar-border ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`
          : isRail
            ? "w-[60px]"
            : "w-60"
      }`}
    >
      {/* Brand & Collapse Header */}
      <div
        className={`shrink-0 h-16 flex items-center ${
          isRail ? "justify-center px-2" : "justify-between gap-2 pl-4 pr-3"
        }`}
      >
        {!isRail && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[10px] bg-action text-action-foreground surface-action flex items-center justify-center shrink-0">
              <Dna className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm leading-tight tracking-tight text-foreground truncate">
                Pedigree PRO
              </div>
              <div className="text-[11px] text-muted-foreground leading-tight mt-0.5 truncate">
                Clinical Pedigree Editor
              </div>
            </div>
          </div>
        )}

        {isMobile ? (
          <button
            ref={mobileCloseRef}
            type="button"
            aria-label="Close navigation"
            onClick={onCloseMobile}
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>{collapseToggle}</TooltipTrigger>
            {isRail && (
              <TooltipContent side="right" sideOffset={8}>
                Expand sidebar
              </TooltipContent>
            )}
          </Tooltip>
        )}
      </div>

      <SidebarSearch isRail={isRail} onOpen={onOpenSearch} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <SidebarNav
          navId={SIDEBAR_NAV_ID}
          location={location}
          isRail={isRail}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
        {!isRail && <OpenCharts onNavigate={isMobile ? onCloseMobile : undefined} />}
      </div>

      {/* Pinned Footer: Profile Dock & Local Status */}
      <div className="shrink-0">
        <ProfileDock
          isRail={isRail}
          onNavigate={(href) => {
            if (isMobile) onCloseMobile();
            onNavigate(href);
          }}
        />
        <SidebarStatus isRail={isRail} isOnline={isOnline} onNavigate={isMobile ? onCloseMobile : undefined} />
      </div>
    </aside>
  );
}

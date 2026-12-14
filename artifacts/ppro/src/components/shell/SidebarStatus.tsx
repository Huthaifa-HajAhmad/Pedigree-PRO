import { Lock, Tag, Wifi, WifiOff } from "lucide-react";
import { Link } from "wouter";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getAppVersion } from "@/lib/version";

interface SidebarStatusProps {
  isRail: boolean;
  isOnline: boolean;
  onNavigate?: () => void;
}

export function SidebarStatus({ isRail, isOnline, onNavigate }: SidebarStatusProps) {
  const version = getAppVersion();

  if (isRail) {
    return (
      <div className="py-2 border-t border-sidebar-border/70 flex flex-col items-center gap-2 text-muted-foreground">
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="img"
              tabIndex={0}
              aria-label="Local encrypted vault"
              className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Local &amp; Encrypted
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="img"
              tabIndex={0}
              aria-label={isOnline ? "Online" : "Offline"}
              className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            {isOnline ? "Online" : "Offline"}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/whats-new"
              onClick={onNavigate}
              data-testid="sidebar-version-link"
              aria-label={`Version ${version} — View changelog`}
              className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-sidebar-accent hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sr-only">{version}</span>
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            {version} · Changelog
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="px-3.5 py-2 border-t border-sidebar-border/70 flex items-center justify-between text-[11px] text-muted-foreground leading-none tabular-nums">
      <span className="inline-flex items-center gap-1.5" title="Local & Encrypted">
        <Lock className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
        <span>Local</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        {isOnline ? (
          <Wifi className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
        ) : (
          <WifiOff className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
        )}
        <span>{isOnline ? "Online" : "Offline"}</span>
      </span>
      <Link
        href="/whats-new"
        onClick={onNavigate}
        data-testid="sidebar-version-link"
        className="inline-flex items-center gap-1 hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        title="View changelog"
      >
        <Tag className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
        <span>{version}</span>
      </Link>
    </div>
  );
}

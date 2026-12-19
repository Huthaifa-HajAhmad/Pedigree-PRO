import { Lock, Tag } from "lucide-react";
import { Link } from "wouter";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getAppVersion } from "@/lib/version";

/** Where the data is, and which version is running. Being offline has its own banner in Layout. */
interface SidebarStatusProps {
  isRail: boolean;
  onNavigate?: () => void;
}

export function SidebarStatus({ isRail, onNavigate }: SidebarStatusProps) {
  const version = getAppVersion();

  if (isRail) {
    return (
      <div className="pb-3 flex flex-col items-center gap-2 text-muted-foreground">
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="img"
              tabIndex={0}
              aria-label="Encrypted on this device"
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Encrypted on this device
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/whats-new"
              onClick={onNavigate}
              data-testid="sidebar-version-link"
              aria-label={`Version ${version} — View changelog`}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-sidebar-accent hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
    <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-0.5 text-[11px] leading-none text-muted-foreground">
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">Encrypted on this device</span>
      </span>
      <Link
        href="/whats-new"
        onClick={onNavigate}
        data-testid="sidebar-version-link"
        aria-label={`Version ${version}, see what's new`}
        title="See what's new"
        className="inline-flex h-6 shrink-0 items-center rounded-full border border-border bg-card px-2 tabular-nums transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {version}
      </Link>
    </div>
  );
}

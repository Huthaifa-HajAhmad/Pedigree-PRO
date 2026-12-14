import { Activity, Dna, LayoutDashboard, Settings, ShieldCheck, Sparkles, UserCircle } from "lucide-react";
import { Link } from "wouter";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export const NAV_ITEMS = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/pedigrees", label: "Pedigrees", icon: Dna },
  { path: "/patients", label: "Patients", icon: Activity },
  { path: "/profiles", label: "Profiles", icon: UserCircle },
  { path: "/settings", label: "Settings", icon: Settings },
  { path: "/whats-new", label: "What's New", icon: Sparkles },
  { path: "/about", label: "About", icon: ShieldCheck },
] as const;

interface SidebarNavProps {
  navId: string;
  location: string;
  isRail: boolean;
  onNavigate?: () => void;
}

export function SidebarNav({ navId, location, isRail, onNavigate }: SidebarNavProps) {
  return (
    <nav id={navId} aria-label="Primary navigation" className="min-h-0 flex-1 overflow-y-auto p-2 space-y-0.5">
      {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
        const isActive = path === "/" ? location === "/" : location === path || location.startsWith(`${path}/`);
        const baseClasses = isRail
          ? "mx-auto flex items-center justify-center w-9 h-9 rounded-lg text-sm transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          : "flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-sm transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
        const stateClasses = isActive
          ? "bg-card border border-border text-foreground font-medium"
          : "border border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-foreground";

        const link = (
          <Link
            key={path}
            href={path}
            data-testid={`nav-${label.toLowerCase()}`}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={`${baseClasses} ${stateClasses}`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary" : ""}`} aria-hidden="true" />
            <span className={isRail ? "sr-only" : "truncate"}>{label}</span>
          </Link>
        );

        if (isRail) {
          return (
            <Tooltip key={path}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>
                {label}
              </TooltipContent>
            </Tooltip>
          );
        }

        return link;
      })}
    </nav>
  );
}

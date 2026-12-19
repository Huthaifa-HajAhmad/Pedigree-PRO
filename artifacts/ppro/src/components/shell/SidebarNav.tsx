import { useGetDashboardStats } from "@workspace/api-client-react";
import { Contact, Dna, LayoutDashboard, Settings, ShieldCheck, Sparkles, UserCircle, Users } from "lucide-react";
import { Link } from "wouter";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export const NAV_ITEMS = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/pedigrees", label: "Pedigrees", icon: Dna },
  { path: "/patients", label: "Patients", icon: Users },
  { path: "/colleagues", label: "Colleagues", icon: Contact },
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
  const { data: stats } = useGetDashboardStats();
  const counts: Partial<Record<string, number>> = {
    "/pedigrees": stats?.total_pedigrees,
    "/patients": stats?.total_patients,
  };

  return (
    <nav id={navId} aria-label="Primary navigation" className="px-3 py-1 space-y-0.5">
      {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
        const isActive = path === "/" ? location === "/" : location === path || location.startsWith(`${path}/`);
        const baseClasses = isRail
          ? "mx-auto flex items-center justify-center w-9 h-9 rounded-full text-sm transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          : "flex items-center gap-2.5 px-3 h-9 rounded-full text-sm transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
        const stateClasses = isActive
          ? "bg-card border border-border text-foreground font-medium surface-raised"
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
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className={isRail ? "sr-only" : "flex-1 truncate"}>{label}</span>
            {!isRail && counts[path] !== undefined && (
              <span className={`text-xs tabular-nums ${isActive ? "text-primary" : ""}`} aria-hidden="true">
                {counts[path]}
              </span>
            )}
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

import { useListProfiles, useSwitchProfile } from "@workspace/api-client-react";
import {
  Activity,
  Check,
  ChevronsUpDown,
  ChevronRight,
  Copy,
  Dna,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  User,
  UserCircle,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { SkipToContent } from "@/components/SkipToContent";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "@/hooks/use-toast";
import { formatKeyFingerprint, getProfileInitials } from "@/lib/dashboard-utils";
import { useTheme } from "@/lib/theme";
import { getAppVersion } from "@/lib/version";

function useOnlineStatus() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  useEffect(() => {
    const go = () => setOnline(true);
    const goOff = () => setOnline(false);
    window.addEventListener("online", go);
    window.addEventListener("offline", goOff);
    return () => {
      window.removeEventListener("online", go);
      window.removeEventListener("offline", goOff);
    };
  }, []);
  return online;
}

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/pedigrees", label: "Pedigrees", icon: Dna },
  { path: "/patients", label: "Patients", icon: Activity },
  { path: "/profiles", label: "Profiles", icon: UserCircle },
  { path: "/settings", label: "Settings", icon: Settings },
  { path: "/whats-new", label: "What's New", icon: Sparkles },
  { path: "/about", label: "About", icon: ShieldCheck },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const { theme, themeId, setTheme } = useTheme();
  const { data: profiles } = useListProfiles();
  const switchProfile = useSwitchProfile();
  const isOnline = useOnlineStatus();
  const isMobile = useIsMobile();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
  const hasMultipleProfiles = Boolean(profiles && profiles.length > 1);

  const handleCopySharingKey = async () => {
    if (!activeProfile?.public_key) return;
    try {
      await navigator.clipboard.writeText(activeProfile.public_key);
      setCopiedKey(true);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      toast({
        title: "Could not copy sharing key",
        description: "Clipboard access is unavailable in this browser context.",
        variant: "destructive",
      });
    }
  };

  const handleNavigateFromMenu = (href: string) => {
    setProfileMenuOpen(false);
    if (isMobile) setSidebarOpen(false);
    navigate(href);
  };

  return (
    <div className="flex min-h-dvh bg-background">
      <SkipToContent />
      {isMobile && (
        <button
          type="button"
          aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
          onClick={() => setSidebarOpen((v) => !v)}
          className="fixed top-3 left-3 z-50 p-2 rounded-lg border border-border bg-card shadow-lg transition-[transform,background-color] duration-150 active:scale-[0.96]"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      )}
      {isMobile && sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setSidebarOpen(false)} />
      )}
      <aside
        className={`flex-shrink-0 border-r border-border flex flex-col transition-transform duration-200 ${
          isMobile ? "fixed inset-y-0 left-0 z-50 w-60" : "w-60"
        } ${isMobile && !sidebarOpen ? "-translate-x-full" : "translate-x-0"}`}
        style={{ background: "hsl(var(--sidebar))" }}
      >
        <div className="px-5 py-5 border-b border-border">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border shadow-xs"
              style={{
                background: `${theme.accent}18`,
                borderColor: `${theme.accent}35`,
              }}
            >
              <Dna className="w-5 h-5" style={{ color: theme.accent }} />
            </div>
            <div>
              <div className="font-bold text-base leading-tight tracking-tight" style={{ color: theme.accent }}>
                Pedigree PRO
              </div>
              <div className="text-xs text-muted-foreground leading-tight mt-0.5 tracking-wide">
                Clinical Pedigree Editor
              </div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map(({ path, label, icon: Icon }) => {
            const isActive = path === "/" ? location === "/" : location === path || location.startsWith(path + "/");
            return (
              <Link key={path} href={path}>
                <div
                  data-testid={`nav-${label.toLowerCase()}`}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm cursor-pointer transition-[transform,background-color,color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                    isActive ? "font-medium" : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  }`}
                  style={isActive ? { background: `${theme.accent}20`, color: theme.accent } : {}}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => isMobile && setSidebarOpen(false)}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                  {isActive && <ChevronRight className="w-3 h-3 ml-auto opacity-60" aria-hidden="true" />}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer — Interactive Profile Dock */}
        <div
          className="flex-shrink-0 border-t border-sidebar-border"
          style={{ background: "hsl(var(--sidebar) / 0.7)" }}
        >
          {activeProfile ? (
            <div className="p-2">
              <Popover open={profileMenuOpen} onOpenChange={setProfileMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-testid="active-profile-indicator"
                    aria-expanded={profileMenuOpen}
                    aria-label={`Profile menu for ${activeProfile.display_name}`}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left group transition-[transform,background-color] duration-150 active:scale-[0.98] hover:bg-sidebar-accent/70 data-[state=open]:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring cursor-pointer"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-semibold tracking-tight border"
                      style={{
                        background: `${theme.accent}18`,
                        borderColor: `${theme.accent}28`,
                        color: theme.accent,
                      }}
                    >
                      {getProfileInitials(activeProfile.display_name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-sidebar-foreground truncate leading-tight">
                        {activeProfile.display_name}
                      </div>
                      <div className="text-[11px] text-sidebar-foreground/65 truncate leading-tight mt-0.5">
                        {activeProfile.role_label}
                      </div>
                    </div>
                    <ChevronsUpDown
                      className="w-3.5 h-3.5 text-sidebar-foreground/45 group-hover:text-sidebar-foreground/80 flex-shrink-0 transition-colors duration-150"
                      aria-hidden="true"
                    />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  side="top"
                  align="start"
                  sideOffset={8}
                  className="w-56 rounded-xl border border-border/80 bg-popover p-1.5 shadow-lg origin-bottom"
                  data-testid="profile-dock-menu"
                >
                  {/* Identity Summary */}
                  <div className="px-2.5 py-2 border-b border-border/60">
                    <div className="text-xs font-semibold text-foreground truncate">{activeProfile.display_name}</div>
                    <div className="text-[11px] text-muted-foreground truncate mt-0.5">{activeProfile.role_label}</div>
                    <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground">
                      <KeyRound className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="font-mono truncate">{formatKeyFingerprint(activeProfile.public_key)}</span>
                      <span className="ml-auto inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                        <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                        Local
                      </span>
                    </div>
                  </div>

                  {/* Quick Utilities */}
                  <div className="py-1 border-b border-border/60 space-y-1">
                    <button
                      type="button"
                      data-testid="profile-menu-copy-key"
                      onClick={handleCopySharingKey}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-accent transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span>{copiedKey ? "Copied sharing key" : "Copy Sharing Key"}</span>
                    </button>

                    <div className="px-2.5 py-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">Appearance</span>
                      <div
                        role="group"
                        aria-label="Color theme"
                        className="inline-flex items-center rounded-lg bg-muted/60 border border-border/60 p-0.5"
                      >
                        <button
                          type="button"
                          data-testid="profile-menu-theme-light"
                          aria-pressed={themeId === "light"}
                          onClick={() => setTheme("light")}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium transition-[transform,background-color,color] duration-150 active:scale-[0.96] cursor-pointer ${
                            themeId === "light"
                              ? "bg-card text-foreground shadow-xs font-semibold"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Sun className="w-3 h-3" aria-hidden="true" />
                          Light
                        </button>
                        <button
                          type="button"
                          data-testid="profile-menu-theme-dark"
                          aria-pressed={themeId === "dark"}
                          onClick={() => setTheme("dark")}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium transition-[transform,background-color,color] duration-150 active:scale-[0.96] cursor-pointer ${
                            themeId === "dark"
                              ? "bg-card text-foreground shadow-xs font-semibold"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Moon className="w-3 h-3" aria-hidden="true" />
                          Dark
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Profile Switcher (only when > 1 profile exists) */}
                  {hasMultipleProfiles && profiles && (
                    <div className="py-1 border-b border-border/60">
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Switch Profile
                      </div>
                      <div className="space-y-0.5 max-h-32 overflow-y-auto">
                        {profiles.map((p) => {
                          const isCurrent = p.id === activeProfile.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={isCurrent || switchProfile.isPending}
                              onClick={() => {
                                switchProfile.mutate(p.id, {
                                  onSuccess: () => setProfileMenuOpen(false),
                                });
                              }}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors duration-150 ${
                                isCurrent
                                  ? "bg-primary/10 text-primary font-medium"
                                  : "text-foreground hover:bg-accent cursor-pointer"
                              }`}
                            >
                              <span className="truncate flex-1">{p.display_name}</span>
                              {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Account & Workspace Navigation */}
                  <div className="pt-1 space-y-0.5">
                    <button
                      type="button"
                      data-testid="profile-menu-manage"
                      onClick={() => handleNavigateFromMenu("/profiles")}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-accent transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      <UserCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span>Manage Profile & Keys</span>
                    </button>
                    <button
                      type="button"
                      data-testid="profile-menu-settings"
                      onClick={() => handleNavigateFromMenu("/settings")}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-accent transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span>Settings</span>
                    </button>
                    <button
                      type="button"
                      data-testid="profile-menu-whats-new"
                      onClick={() => handleNavigateFromMenu("/whats-new")}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-accent transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span>What&apos;s New</span>
                      <span className="ml-auto font-mono text-[10px] text-muted-foreground">{getAppVersion()}</span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          ) : (
            <div className="p-2">
              <Link href="/profiles" className="block">
                <div
                  data-testid="no-profile-indicator"
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border-0 bg-transparent hover:bg-sidebar-accent/70 transition-colors cursor-pointer text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="text-xs text-muted-foreground font-medium">Set up clinician profile</div>
                </div>
              </Link>
            </div>
          )}

          {/* Metadata Row */}
          <div className="px-3.5 py-2 border-t border-sidebar-border/60 flex items-center justify-between text-[11px] text-sidebar-foreground/60 leading-none tabular-nums">
            <span className="inline-flex items-center gap-1.5" title="Local & Encrypted">
              <Lock className="w-3 h-3 flex-shrink-0 opacity-65" aria-hidden="true" />
              <span>Local</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              {isOnline ? (
                <Wifi className="w-3 h-3 flex-shrink-0 opacity-65" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3 h-3 flex-shrink-0 opacity-65" aria-hidden="true" />
              )}
              <span>{isOnline ? "Online" : "Offline"}</span>
            </span>
            <Link
              href="/whats-new"
              onClick={() => {
                if (isMobile) setSidebarOpen(false);
              }}
              className="inline-flex items-center gap-1 hover:text-sidebar-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring rounded"
              title="View changelog"
            >
              <Tag className="w-3 h-3 flex-shrink-0 opacity-65" aria-hidden="true" />
              <span>{getAppVersion()}</span>
            </Link>
          </div>
        </div>
      </aside>
      {!isOnline && (
        <div
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium bg-amber-500/90 text-amber-950 border-b border-amber-400"
          aria-live="polite"
        >
          <WifiOff className="w-3 h-3" aria-hidden="true" />
          <span>You are offline — Pedigree PRO works locally. All data is saved on this device.</span>
        </div>
      )}
      <main id="main-content" className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}

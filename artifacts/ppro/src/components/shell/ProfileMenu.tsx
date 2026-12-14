import type { LocalProfile } from "@workspace/api-client-react";
import { Check, Copy, KeyRound, Lock, Moon, Settings, Sparkles, Sun, UserCircle } from "lucide-react";
import { PopoverContent } from "@/components/ui/popover";
import { formatKeyFingerprint } from "@/lib/dashboard-utils";
import { getAppVersion } from "@/lib/version";

interface ProfileMenuProps {
  activeProfile: LocalProfile;
  profiles: LocalProfile[];
  isRail: boolean;
  copiedKey: boolean;
  themeId: "light" | "dark";
  isSwitchingProfile: boolean;
  onCopyKey: () => void;
  onSetTheme: (mode: "light" | "dark") => void;
  onSwitchProfile: (profileId: string) => void;
  onNavigate: (href: string) => void;
}

export function ProfileMenu({
  activeProfile,
  profiles,
  isRail,
  copiedKey,
  themeId,
  isSwitchingProfile,
  onCopyKey,
  onSetTheme,
  onSwitchProfile,
  onNavigate,
}: ProfileMenuProps) {
  const hasMultipleProfiles = profiles.length > 1;

  return (
    <PopoverContent
      side={isRail ? "right" : "top"}
      align={isRail ? "end" : "start"}
      sideOffset={8}
      className="w-56 rounded-xl border border-border bg-popover p-1.5 shadow-md"
      data-testid="profile-dock-menu"
    >
      {/* Identity Summary */}
      <div className="px-2.5 py-2 border-b border-border/70">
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
      <div className="py-1 border-b border-border/70 space-y-1">
        <button
          type="button"
          data-testid="profile-menu-copy-key"
          onClick={onCopyKey}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          {copiedKey ? (
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          )}
          <span>{copiedKey ? "Copied sharing key" : "Copy Sharing Key"}</span>
        </button>

        <div className="px-2.5 py-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">Appearance</span>
          <div
            role="group"
            aria-label="Color theme"
            className="inline-flex items-center rounded-lg bg-muted border border-border p-0.5"
          >
            <button
              type="button"
              data-testid="profile-menu-theme-light"
              aria-pressed={themeId === "light"}
              onClick={() => onSetTheme("light")}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
                themeId === "light"
                  ? "bg-card text-foreground border border-border font-semibold"
                  : "border border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sun className="w-3 h-3" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              data-testid="profile-menu-theme-dark"
              aria-pressed={themeId === "dark"}
              onClick={() => onSetTheme("dark")}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
                themeId === "dark"
                  ? "bg-card text-foreground border border-border font-semibold"
                  : "border border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Moon className="w-3 h-3" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>
      </div>

      {/* Profile Switcher (only when > 1 profile exists) */}
      {hasMultipleProfiles && (
        <div className="py-1 border-b border-border/70">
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
                  disabled={isCurrent || isSwitchingProfile}
                  onClick={() => onSwitchProfile(p.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                    isCurrent
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-foreground hover:bg-muted cursor-pointer"
                  }`}
                >
                  <span className="truncate flex-1">{p.display_name}</span>
                  {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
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
          onClick={() => onNavigate("/profiles")}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <UserCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>Manage Profile &amp; Keys</span>
        </button>
        <button
          type="button"
          data-testid="profile-menu-settings"
          onClick={() => onNavigate("/settings")}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          data-testid="profile-menu-whats-new"
          onClick={() => onNavigate("/whats-new")}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>What&apos;s New</span>
          <span className="ml-auto font-mono text-[10px] text-muted-foreground tabular-nums">{getAppVersion()}</span>
        </button>
      </div>
    </PopoverContent>
  );
}

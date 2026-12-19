import { useListProfiles, useSwitchProfile } from "@workspace/api-client-react";
import { ChevronsUpDown, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ProfileMenu } from "@/components/shell/ProfileMenu";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import { getProfileInitials } from "@/lib/dashboard-utils";
import { useTheme } from "@/lib/theme";

interface ProfileDockProps {
  isRail: boolean;
  onNavigate: (href: string) => void;
}

export function ProfileDock({ isRail, onNavigate }: ProfileDockProps) {
  const { themeId, setTheme } = useTheme();
  const { data: profiles } = useListProfiles();
  const switchProfile = useSwitchProfile();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;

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
    onNavigate(href);
  };

  if (!activeProfile) {
    const setupLink = (
      <Link
        href="/profiles"
        data-testid="no-profile-indicator"
        className={
          isRail
            ? "mx-auto flex items-center justify-center w-9 h-9 rounded-lg hover:bg-sidebar-accent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            : "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-sidebar-accent transition-colors duration-150 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        }
      >
        <span className="w-8 h-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0">
          <User className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        </span>
        <span className={isRail ? "sr-only" : "text-xs text-muted-foreground font-medium truncate"}>
          Set up clinician profile
        </span>
      </Link>
    );

    return (
      <div className="p-2">
        {isRail ? (
          <Tooltip>
            <TooltipTrigger asChild>{setupLink}</TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              Set up clinician profile
            </TooltipContent>
          </Tooltip>
        ) : (
          setupLink
        )}
      </div>
    );
  }

  const triggerButton = (
    <button
      type="button"
      data-testid="active-profile-indicator"
      aria-expanded={profileMenuOpen}
      aria-label={`Profile menu for ${activeProfile.display_name}`}
      className={
        isRail
          ? "mx-auto flex items-center justify-center w-9 h-9 rounded-full transition-[transform,background-color] duration-150 active:scale-[0.98] hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          : "w-full flex items-center gap-2.5 px-2 py-2 rounded-full text-left group transition-[transform,background-color] duration-150 active:scale-[0.98] hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      }
    >
      <span className="w-8 h-8 rounded-full bg-secondary border border-secondary-border text-foreground flex items-center justify-center shrink-0 text-xs font-semibold tracking-tight">
        {getProfileInitials(activeProfile.display_name)}
      </span>
      {!isRail && (
        <>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-sidebar-foreground truncate leading-tight">
              {activeProfile.display_name}
            </span>
            <span className="block text-[11px] text-muted-foreground truncate leading-tight mt-0.5">
              {activeProfile.role_label}
            </span>
          </span>
          <ChevronsUpDown
            className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground shrink-0 transition-colors duration-150"
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );

  return (
    <div className="p-2">
      <Popover open={profileMenuOpen} onOpenChange={setProfileMenuOpen}>
        {isRail ? (
          <Tooltip open={profileMenuOpen ? false : undefined}>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              {activeProfile.display_name}
            </TooltipContent>
          </Tooltip>
        ) : (
          <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
        )}

        <ProfileMenu
          activeProfile={activeProfile}
          profiles={profiles ?? []}
          isRail={isRail}
          copiedKey={copiedKey}
          themeId={themeId}
          isSwitchingProfile={switchProfile.isPending}
          onCopyKey={handleCopySharingKey}
          onSetTheme={setTheme}
          onSwitchProfile={(profileId) => {
            switchProfile.mutate(profileId, {
              onSuccess: () => setProfileMenuOpen(false),
            });
          }}
          onNavigate={handleNavigateFromMenu}
        />
      </Popover>
    </div>
  );
}

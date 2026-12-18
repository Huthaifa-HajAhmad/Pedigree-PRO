import { Menu, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { SkipToContent } from "@/components/SkipToContent";
import { AppSidebar } from "@/components/shell/AppSidebar";
import { QuickSearch } from "@/components/shell/QuickSearch";
import { useSidebarCollapsed } from "@/components/shell/use-sidebar-collapsed";
import { useIsMobile } from "@/hooks/use-mobile";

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

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const isOnline = useOnlineStatus();
  const isMobile = useIsMobile();
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileDrawer = useCallback((restoreFocus = true) => {
    setSidebarOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => menuButtonRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isSearchShortcut = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k";
      if (!isSearchShortcut) return;
      e.preventDefault();
      // Never open over another dialog, above all not behind the privacy lock screen.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      setSidebarOpen(false);
      setSearchOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Reset main pane scroll position on route change.
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [location]);

  // Close mobile drawer on Escape unless a child overlay (e.g. Popover) already handled it.
  useEffect(() => {
    if (!isMobile || !sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        closeMobileDrawer(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobile, sidebarOpen, closeMobileDrawer]);

  const drawerModalActive = isMobile && sidebarOpen;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-sidebar print:h-auto print:overflow-visible">
      <SkipToContent />

      {!isOnline && (
        <div
          className="shrink-0 flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium bg-amber-500/90 text-amber-950 border-b border-amber-400"
          aria-live="polite"
        >
          <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>You are offline — Pedigree PRO works locally. All data is saved on this device.</span>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {isMobile && (
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            inert={drawerModalActive ? true : undefined}
            onClick={() => setSidebarOpen((v) => !v)}
            className="absolute top-3 left-3 z-40 p-2 rounded-full border border-border bg-card text-foreground hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            {sidebarOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        )}

        {drawerModalActive && (
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/50" onClick={() => closeMobileDrawer(true)} />
        )}

        <AppSidebar
          location={location}
          isMobile={isMobile}
          mobileOpen={sidebarOpen}
          collapsed={collapsed}
          isOnline={isOnline}
          onToggleCollapse={toggleCollapsed}
          onCloseMobile={() => closeMobileDrawer(true)}
          onNavigate={navigate}
          onOpenSearch={() => {
            setSidebarOpen(false);
            setSearchOpen(true);
          }}
        />

        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          inert={drawerModalActive ? true : undefined}
          className="min-w-0 flex-1 overflow-y-auto bg-background focus:outline-none max-md:pt-14 md:my-2.5 md:mr-2.5 md:rounded-2xl md:border md:border-border surface-raised print:overflow-visible"
        >
          {children}
        </main>
      </div>

      {searchOpen && <QuickSearch onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

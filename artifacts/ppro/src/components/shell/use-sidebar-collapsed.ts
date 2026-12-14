import { useCallback, useEffect, useState } from "react";
import { safeGetItem, safeSetItem } from "@/lib/safe-local-storage";

export const SIDEBAR_COLLAPSED_STORAGE_KEY = "ppro_sidebar_collapsed";
const AUTO_COLLAPSE_BREAKPOINT = 1024;

interface SidebarCollapseState {
  collapsed: boolean;
  hasExplicitPreference: boolean;
}

function readInitialCollapsed(): SidebarCollapseState {
  const stored = safeGetItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
  if (stored === "1") return { collapsed: true, hasExplicitPreference: true };
  if (stored === "0") return { collapsed: false, hasExplicitPreference: true };
  const narrow = typeof window !== "undefined" ? window.innerWidth < AUTO_COLLAPSE_BREAKPOINT : false;
  return { collapsed: narrow, hasExplicitPreference: false };
}

export function useSidebarCollapsed() {
  const [state, setState] = useState<SidebarCollapseState>(readInitialCollapsed);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(`(max-width: ${AUTO_COLLAPSE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setState((prev) =>
        prev.hasExplicitPreference
          ? prev
          : { collapsed: window.innerWidth < AUTO_COLLAPSE_BREAKPOINT, hasExplicitPreference: false },
      );
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const toggle = useCallback(() => {
    setState((prev) => {
      const nextCollapsed = !prev.collapsed;
      safeSetItem(SIDEBAR_COLLAPSED_STORAGE_KEY, nextCollapsed ? "1" : "0");
      return { collapsed: nextCollapsed, hasExplicitPreference: true };
    });
  }, []);

  return { collapsed: state.collapsed, toggle };
}

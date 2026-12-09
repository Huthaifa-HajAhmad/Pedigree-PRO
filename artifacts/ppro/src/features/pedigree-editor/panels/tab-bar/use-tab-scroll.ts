import { useCallback, useEffect, useRef, useState } from "react";
import type { TabEntry } from "./types";

/** Tracks whether the tab rail can scroll left or right, so the edge fades show only when useful. */
export function useTabScroll(tabs: TabEntry[]) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollIndicators = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    updateScrollIndicators();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollIndicators, { passive: true });
    const observer = new ResizeObserver(updateScrollIndicators);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", updateScrollIndicators);
      observer.disconnect();
    };
  }, [updateScrollIndicators, tabs]);

  return { scrollContainerRef, canScrollLeft, canScrollRight };
}

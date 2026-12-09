import { useEffect, useState, type RefObject } from "react";

/** Tracks whether the ribbon can scroll left or right, so the edge fade shadows show only when needed. */
export function useRibbonFades(scrollRef: RefObject<HTMLDivElement | null>) {
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setShowLeftFade(el.scrollLeft > 4);
      setShowRightFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", update); ro.disconnect(); };
  }, [scrollRef]);

  return { showLeftFade, showRightFade };
}

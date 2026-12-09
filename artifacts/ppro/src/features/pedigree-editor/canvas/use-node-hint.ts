import { useCallback, useEffect, useRef, useState } from "react";

// Shows the "Ctrl+drag" hint after the pointer has rested on a person for 1.5 seconds.
export function useNodeHint() {
  const [showHint, setShowHint] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onMouseEnter = useCallback(() => {
    hoverTimerRef.current = setTimeout(() => setShowHint(true), 1500);
  }, []);

  // Used when the pointer leaves and when a drag starts: either way the hint goes away and the timer stops.
  const hideHint = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setShowHint(false);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  return { showHint, onMouseEnter, hideHint };
}

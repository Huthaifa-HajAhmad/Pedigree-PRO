import { useCallback, useRef, useState } from "react";

const OPEN_DELAY = 75;
const CLOSE_DELAY = 200;

type Timer = ReturnType<typeof setTimeout> | null;

/** The two hover timers (one per flyout) and how to cancel them. */
function useHoverTimers() {
  const typeTimerRef = useRef<Timer>(null);
  const addTimerRef = useRef<Timer>(null);

  const cancelTypeTimer = useCallback(() => {
    if (typeTimerRef.current !== null) { clearTimeout(typeTimerRef.current); typeTimerRef.current = null; }
  }, []);

  const cancelAddTimer = useCallback(() => {
    if (addTimerRef.current !== null) { clearTimeout(addTimerRef.current); addTimerRef.current = null; }
  }, []);

  const clearHoverTimers = useCallback(() => {
    cancelTypeTimer();
    cancelAddTimer();
  }, [cancelTypeTimer, cancelAddTimer]);

  return { typeTimerRef, addTimerRef, cancelTypeTimer, cancelAddTimer, clearHoverTimers };
}

/** Which flyout is open, and the hover timers that open or close it after a short pause. */
export function useFlyoutHover() {
  const [expandType, setExpandType] = useState(false);
  const [expandAdd, setExpandAdd] = useState(false);
  const expandTypeRef = useRef(expandType);
  const expandAddRef = useRef(expandAdd);
  expandTypeRef.current = expandType;
  expandAddRef.current = expandAdd;
  const { typeTimerRef, addTimerRef, cancelTypeTimer, cancelAddTimer, clearHoverTimers } = useHoverTimers();

  const handleTypeEnter = useCallback(() => {
    cancelTypeTimer();
    cancelAddTimer();
    setExpandAdd(false);
    typeTimerRef.current = setTimeout(() => { setExpandType(true); }, OPEN_DELAY);
  }, [cancelTypeTimer, cancelAddTimer, typeTimerRef]);

  const handleTypeLeave = useCallback(() => {
    cancelTypeTimer();
    typeTimerRef.current = setTimeout(() => { setExpandType(false); }, CLOSE_DELAY);
  }, [cancelTypeTimer, typeTimerRef]);

  const handleAddEnter = useCallback(() => {
    cancelAddTimer();
    cancelTypeTimer();
    setExpandType(false);
    addTimerRef.current = setTimeout(() => { setExpandAdd(true); }, OPEN_DELAY);
  }, [cancelTypeTimer, cancelAddTimer, addTimerRef]);

  const handleAddLeave = useCallback(() => {
    cancelAddTimer();
    addTimerRef.current = setTimeout(() => { setExpandAdd(false); }, CLOSE_DELAY);
  }, [cancelAddTimer, addTimerRef]);

  return {
    expandType,
    expandAdd,
    setExpandType,
    setExpandAdd,
    expandTypeRef,
    expandAddRef,
    handleTypeEnter,
    handleTypeLeave,
    handleAddEnter,
    handleAddLeave,
    cancelTypeTimer,
    cancelAddTimer,
    clearHoverTimers,
  };
}

export type FlyoutHover = ReturnType<typeof useFlyoutHover>;

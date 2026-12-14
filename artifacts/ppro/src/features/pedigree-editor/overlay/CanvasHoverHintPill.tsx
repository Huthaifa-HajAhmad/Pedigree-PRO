import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CanvasHoverHintRequest } from "./quick-settings/types";
import { safeGetItem, safeSetItem } from "@/lib/safe-local-storage";

export const HOVER_HINT_DELAY_MS = 1400;
export const QUICK_SETTINGS_HINT_USES_KEY = "ppro_quick_settings_hint_uses";
export const QUICK_SETTINGS_HINT_RETIRE_COUNT = 3;

export function getQuickSettingsHintUses(): number {
  const raw = safeGetItem(QUICK_SETTINGS_HINT_USES_KEY);
  const parsed = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function recordQuickSettingsUsage(): number {
  const next = getQuickSettingsHintUses() + 1;
  safeSetItem(QUICK_SETTINGS_HINT_USES_KEY, String(next));
  return next;
}

export interface ActiveHoverHint {
  text: string;
  x: number;
  y: number;
}

export function useCanvasHoverHint(disabled: boolean) {
  const [activeHint, setActiveHint] = useState<ActiveHoverHint | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usesRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideHint = useCallback(() => {
    clearTimer();
    setActiveHint(null);
  }, [clearTimer]);

  const markQuickSettingsUsed = useCallback(() => {
    usesRef.current = recordQuickSettingsUsage();
  }, []);

  const showHint = useCallback(
    (request: CanvasHoverHintRequest) => {
      clearTimer();
      setActiveHint(null);
      if (disabled) return;

      if (usesRef.current === null) {
        usesRef.current = getQuickSettingsHintUses();
      }
      const retired = usesRef.current >= QUICK_SETTINGS_HINT_RETIRE_COUNT;
      let resolvedText: string | null = request.text;
      if (retired) {
        if (request.isQuickSettingsOnly) {
          resolvedText = null;
        } else if (request.fallbackText) {
          resolvedText = request.fallbackText;
        }
      }
      if (!resolvedText) return;

      const textToDisplay = resolvedText;
      const anchorX = request.clientX;
      const anchorY = request.clientY;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setActiveHint({ text: textToDisplay, x: anchorX, y: anchorY });
      }, HOVER_HINT_DELAY_MS);
    },
    [clearTimer, disabled],
  );

  useEffect(() => {
    if (disabled) {
      hideHint();
    }
  }, [disabled, hideHint]);

  useEffect(() => clearTimer, [clearTimer]);

  return { activeHint, showHint, hideHint, markQuickSettingsUsed };
}

export function CanvasHoverHintPill({ hint }: { hint: ActiveHoverHint | null }) {
  if (!hint) return null;

  const estHalfW = Math.min(140, Math.max(70, hint.text.length * 3.4 + 14));
  const clampedX =
    typeof window !== "undefined" ? Math.max(estHalfW + 8, Math.min(hint.x, window.innerWidth - estHalfW - 8)) : hint.x;
  const placeBelow = hint.y < 52;
  const clampedY = placeBelow ? hint.y + 18 : hint.y - 16;

  const pill = (
    <div
      aria-hidden="true"
      data-testid="canvas-hover-hint"
      className="fixed z-50 pointer-events-none select-none rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm whitespace-nowrap animate-in fade-in duration-150"
      style={{
        left: clampedX,
        top: clampedY,
        transform: placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
      }}
    >
      {hint.text}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(pill, document.body) : pill;
}

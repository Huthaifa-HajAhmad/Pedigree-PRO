export type QuickSettingsKind = "genotype" | "label" | "age" | "node" | "edge" | "sibship" | "rail";

export interface QuickSettingsTarget {
  kind: QuickSettingsKind;
  clientX: number;
  clientY: number;
  /** Optional anchor DOM id measured once at open time to align beside the element */
  anchorElementId?: string;
  nodeId?: string;
  edgeId?: string;
}

export interface CanvasHoverHintRequest {
  /** Short, direct hint copy shown after prolonged hover */
  text: string;
  /** True when the hint is purely about double-clicking for quick settings (auto-retires after 3 uses) */
  isQuickSettingsOnly?: boolean;
  /** Fallback text shown once quick-settings hints retire (e.g. "Ctrl+drag to extend line") */
  fallbackText?: string;
  clientX: number;
  clientY: number;
}

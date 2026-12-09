import { AlertTriangle, Baby, Circle, Diamond, Square } from "lucide-react";
import { ICON_CLS } from "./menu-classes";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The shape that stands for a node's sex, shown next to its name. */
export function TypeIcon({ type }: { type: PedigreeNode["type"] }) {
  switch (type) {
    case "male":       return <Square className={ICON_CLS} />;
    case "female":     return <Circle className={ICON_CLS} />;
    case "unknown":    return <Diamond className={ICON_CLS} />;
    case "pregnancy":  return <Baby className={ICON_CLS} />;
    case "sab":        return <AlertTriangle className={ICON_CLS} />;
  }
}

/** A small heading that starts a group of menu items. */
export function MenuGroupLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <div className="px-3 pt-2 pb-0.5 flex items-baseline gap-1.5">
      <span className="text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      {hint && <span className="text-xs text-muted-foreground/60 italic">{hint}</span>}
    </div>
  );
}

export function MenuSeparator() {
  return <div className="border-t border-border my-0.5" />;
}

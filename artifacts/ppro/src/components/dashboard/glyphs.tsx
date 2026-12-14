import { Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import type { ActivityTone } from "@/lib/dashboard-utils";

/** Miniature clinical pedigree triad SVG matching Pedigree PRO's canvas symbology. */
export function MiniPedigreeGlyph({ hasNodes }: { hasNodes: boolean }) {
  return (
    <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" className="shrink-0">
      <line x1="8.5" y1="7" x2="15.5" y2="7" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
      <line x1="12" y1="7" x2="12" y2="14.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
      <rect x="3.5" y="4.5" width="5" height="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="18" cy="7" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect
        x="9.5"
        y="14.5"
        width="5"
        height="5"
        fill={hasNodes ? "currentColor" : "none"}
        fillOpacity={hasNodes ? "0.85" : "0"}
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** Clinical sex glyph for patient rows. */
export function PatientSexGlyph({ sex }: { sex: string | null | undefined }) {
  const normalized = (sex ?? "").toLowerCase();
  return (
    <svg aria-hidden="true" width={14} height={14} viewBox="-9 -9 18 18" className="shrink-0">
      {normalized === "male" || normalized === "m" ? (
        <rect x={-5.5} y={-5.5} width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : normalized === "female" || normalized === "f" ? (
        <circle cx={0} cy={0} r={5.8} fill="none" stroke="currentColor" strokeWidth={1.6} />
      ) : (
        <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="none" stroke="currentColor" strokeWidth={1.6} />
      )}
    </svg>
  );
}

export function ActivityToneIcon({ tone }: { tone: ActivityTone }) {
  switch (tone) {
    case "created":
      return (
        <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "deleted":
      return (
        <span className="w-7 h-7 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 flex items-center justify-center shrink-0">
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "profile":
      return (
        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
    case "updated":
      return (
        <span className="w-7 h-7 rounded-lg bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      );
  }
}

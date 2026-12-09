import type { ReactNode } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { PanelSection } from "@/components/shared/panels/PanelSection";

/** The person picker for the risk figures. The figures for the chosen person are passed in as children. */
export function IndividualRiskSection({ validNodes, effectiveFocusId, onFocusChange, getDisplayName, children }: {
  validNodes: PedigreeNode[];
  effectiveFocusId: string | null;
  onFocusChange: (id: string | null) => void;
  getDisplayName: (n: PedigreeNode) => string;
  children: ReactNode;
}) {
  return (
    <PanelSection title="Individual Risk">
      {validNodes.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No individuals on canvas yet.</p>
      ) : (
        <>
          <select
            id="risk-individual-select"
            value={effectiveFocusId ?? ""}
            onChange={(e) => onFocusChange(e.target.value || null)}
            className="w-full text-xs bg-background border border-border/80 rounded-lg px-2.5 py-1.5 mb-2 text-foreground outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 transition-all duration-200"
          >
            <option value="">— select individual —</option>
            {validNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {getDisplayName(n)}{n.proband ? " (Proband)" : n.affected ? " (Aff)" : n.carrier ? " (Carrier)" : ""}
              </option>
            ))}
          </select>

          {children}

          {!effectiveFocusId && (
            <p className="text-xs text-muted-foreground italic">Mark a proband or pick an individual above.</p>
          )}
        </>
      )}
    </PanelSection>
  );
}

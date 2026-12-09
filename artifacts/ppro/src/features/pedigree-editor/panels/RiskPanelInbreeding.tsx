import { Info } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { calculateInbreeding } from "@/lib/inbreeding";

function InfoButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Coefficient of Inbreeding info"
      onClick={onClick}
      className="text-muted-foreground hover:text-primary p-0.5 hover:bg-accent/40 rounded transition-colors mr-0.5"
    >
      <Info className="w-3.5 h-3.5" />
    </button>
  );
}

// Stands in for a person who is not on the canvas. The name list reads only id, type and label,
// so the remaining required fields get neutral values.
function standInNode(nodeId: string, label: string): PedigreeNode {
  return { id: nodeId, type: "unknown", label, affected: false, carrier: false, deceased: false, proband: false, age: "", x: 0, y: 0 };
}

/** The inbreeding coefficient of each person who has one. Shows a note when the pedigree cannot be checked. */
export function InbreedingSection({ coefficients, nodes, getDisplayName, onInfo }: {
  coefficients: ReturnType<typeof calculateInbreeding> | null;
  nodes: PedigreeNode[];
  getDisplayName: (n: PedigreeNode) => string;
  onInfo: () => void;
}) {
  if (coefficients === null) {
    return (
      <PanelSection title="Inbreeding Coefficients (F)">
        <p className="text-xs text-muted-foreground">Cannot calculate: the pedigree has invalid parent relationships.</p>
      </PanelSection>
    );
  }
  if (coefficients.length === 0) {
    return (
      <PanelSection title="Inbreeding Coefficients (F)" actions={<InfoButton onClick={onInfo} />}>
        <p className="text-xs text-muted-foreground italic">No inbreeding detected from the recorded ancestry; missing ancestors are assumed unrelated.</p>
      </PanelSection>
    );
  }
  return (
    <PanelSection title="Inbreeding Coefficients (F)" actions={<InfoButton onClick={onInfo} />}>
      <div className="space-y-1.5">
        {coefficients.map((res) => (
          <div key={res.nodeId} className="flex justify-between items-center bg-card/50 border border-border/80 rounded-lg px-2.5 py-1.5">
            <span className="text-xs font-medium text-foreground">
              {getDisplayName(nodes.find((n) => n.id === res.nodeId) ?? standInNode(res.nodeId, res.label))}
            </span>
            <span className="text-xs font-bold text-primary bg-background border border-border/50 px-1.5 py-0.5 rounded">
              F = {(res.fValue * 100).toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </PanelSection>
  );
}

/** The note on what X-linked inbreeding means, with the focused person's own figure. */
export function XInbreedingSection({ description }: { description: string }) {
  return (
    <PanelSection title="X-linked inbreeding">
      <p className="text-xs text-muted-foreground">For females, this is the chance their two X copies are identical by descent. It differs from autosomal inbreeding.</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </PanelSection>
  );
}

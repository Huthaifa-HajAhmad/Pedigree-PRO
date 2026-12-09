import { Stethoscope } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";

/** Free-text clinical notes for the node. Collapsed by default. */
export function ClinicalNotesSection({ notes, onChange }: { notes: string | undefined; onChange: (notes: string) => void }) {
  return (
    <PanelSection title="Clinical Notes" icon={<Stethoscope className="w-3 h-3" />} defaultOpen={false}>
      <textarea id="prop-node-notes" value={notes ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Longer clinical observations…" rows={3}
        className="w-full bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none transition-all duration-200 resize-none" />
    </PanelSection>
  );
}

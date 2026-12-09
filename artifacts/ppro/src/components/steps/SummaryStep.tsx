import { AlertTriangle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * What the checked import found about the file's creator signature.
 * - verified: the backend checked the signature and kept it.
 * - not_verified: the file had a signature, but it was not kept for the stored copy.
 * - unsigned: the file has no creator signature to check.
 */
export type ProvenanceOutcome = "verified" | "not_verified" | "unsigned";

const OUTCOME_TEXT: Record<ProvenanceOutcome, { heading: string; body: string }> = {
  verified: {
    heading: "Verified",
    body: "The file's recorded hash matches its content and the creator signature checks out. The original creator is kept.",
  },
  not_verified: {
    heading: "Not verified",
    body: "The file has a creator signature, but it could not be kept for the stored copy. This pedigree is not marked as verified.",
  },
  unsigned: {
    heading: "No creator signature",
    body: "This file has no creator signature, so its author cannot be checked.",
  },
};

interface SummaryStepProps {
  title: string;
  outcome: ProvenanceOutcome;
  onOpen: () => void;
}

export function SummaryStep({ title, outcome, onOpen }: SummaryStepProps) {
  const text = OUTCOME_TEXT[outcome];
  const Icon = outcome === "verified" ? ShieldCheck : AlertTriangle;
  const iconClass = outcome === "verified" ? "text-primary" : "text-warning";

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 p-3 border border-border rounded bg-muted/30">
        <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${iconClass}`} />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{title}</div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground mt-2">Provenance check</div>
          <div className="text-sm font-semibold mt-0.5">{text.heading}</div>
          <div className="text-xs text-muted-foreground mt-1">{text.body}</div>
        </div>
      </div>
      <Button onClick={onOpen} className="w-full">Open pedigree</Button>
    </div>
  );
}

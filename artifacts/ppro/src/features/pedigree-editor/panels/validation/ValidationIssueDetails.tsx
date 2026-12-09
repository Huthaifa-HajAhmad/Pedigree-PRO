import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { ValidationIssue } from "@/lib/validate-types";
import { Wrench } from "lucide-react";

/** The expanded part of a validation issue: detail text, affected node names, and the action buttons. */
export function ValidationIssueDetails({
  issue, nodes, severityColor, fixLabel, onFocus, onApplyFix,
}: {
  issue: ValidationIssue;
  nodes: PedigreeNode[];
  severityColor: string;
  fixLabel: string | undefined;
  onFocus: () => void;
  onApplyFix: () => void;
}) {
  const affectedNames = issue.nodeIds
    .map((id) => nodes.find((n) => n.id === id)?.label || id.slice(0, 6))
    .filter(Boolean);

  return (
    <div className="px-4 pb-3 space-y-2.5">
      {issue.detail && (
        <p className="text-xs text-muted-foreground leading-relaxed">{issue.detail}</p>
      )}
      {affectedNames.length > 0 && (
        <div>
          <span className="text-xs text-muted-foreground uppercase tracking-wider text-[10px] font-semibold">Affected: </span>
          <span className="text-xs font-medium" style={{ color: severityColor }}>
            {affectedNames.join(", ")}
          </span>
        </div>
      )}
      <div className="flex gap-2">
        {issue.nodeIds.length > 0 && (
          <button
            onClick={onFocus}
            className="text-[11px] px-2.5 py-1 border rounded-lg transition-all duration-200 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-semibold flex-1 text-center"
            style={{ borderColor: severityColor, color: severityColor }}
          >
            Select nodes
          </button>
        )}
        {fixLabel && (
          <button
            onClick={onApplyFix}
            className="text-[11px] px-2.5 py-1 bg-primary text-primary-foreground rounded-lg transition-all duration-200 hover:bg-primary/95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-semibold flex items-center justify-center gap-1 flex-1 text-center"
          >
            <Wrench className="w-3 h-3" />
            <span>{fixLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}

import { ChevronDown, ChevronRight } from "lucide-react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { ISSUE_TYPE_LABELS } from "@/lib/validate-pedigree";
import type { ValidationIssue } from "@/lib/validate-types";
import { FIX_LABELS, fixUpdaterFor } from "@/features/pedigree-editor/panels/validation/validation-fixes";
import { ValidationIssueDetails } from "@/features/pedigree-editor/panels/validation/ValidationIssueDetails";

export function ValidationIssueRow({
  issue, expanded, onToggle, onFocus, nodes,
}: {
  issue: ValidationIssue;
  expanded: boolean;
  onToggle: () => void;
  onFocus: () => void;
  nodes: PedigreeNode[];
}) {
  const { ops } = usePedigreeEditor();
  const isError = issue.severity === "error";
  const severityColor = isError ? "hsl(var(--destructive))" : "hsl(var(--warning))";
  const fixLabel = FIX_LABELS[issue.type];

  const handleApplyFix = () => {
    const updater = fixUpdaterFor(issue);
    if (updater) ops.updateCanvas(updater);
  };

  return (
    <div className={`border-l-2 ${isError ? "border-red-500" : "border-yellow-500"}`}>
      <ValidationIssueHeader issue={issue} expanded={expanded} severityColor={severityColor} onToggle={onToggle} />

      {expanded && (
        <ValidationIssueDetails
          issue={issue}
          nodes={nodes}
          severityColor={severityColor}
          fixLabel={fixLabel}
          onFocus={onFocus}
          onApplyFix={handleApplyFix}
        />
      )}
    </div>
  );
}

/** The clickable top line of an issue: colour dot, type label, message and an expand arrow. */
function ValidationIssueHeader({
  issue, expanded, severityColor, onToggle,
}: {
  issue: ValidationIssue;
  expanded: boolean;
  severityColor: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="w-full flex items-start gap-2 px-3 py-2.5 text-left hover:bg-accent transition-colors"
      onClick={onToggle}
    >
      <span
        className="mt-1 flex-shrink-0 w-1.5 h-1.5 rounded-full"
        style={{ background: severityColor }}
      />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium" style={{ color: severityColor }}>
          {ISSUE_TYPE_LABELS[issue.type]}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5 truncate">{issue.message}</div>
      </div>
      {expanded ? (
        <ChevronDown className="w-3 h-3 text-muted-foreground flex-shrink-0 mt-0.5" />
      ) : (
        <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0 mt-0.5" />
      )}
    </button>
  );
}

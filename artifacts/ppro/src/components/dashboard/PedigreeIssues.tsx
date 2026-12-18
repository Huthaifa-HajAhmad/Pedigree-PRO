import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { ValidationIssue } from "@/lib/validate-pedigree";

const MAX_ROWS = 4;

interface PedigreeIssuesProps {
  issues: ValidationIssue[];
  nodes: PedigreeNode[];
  autoLabels: Map<string, string>;
}

export function PedigreeIssues({ issues, nodes, autoLabels }: PedigreeIssuesProps) {
  if (issues.length === 0) {
    return (
      <p className="px-4 pb-4 text-[13px] text-muted-foreground">
        No structure issues found. These checks cover how people are connected, not the clinical details.
      </p>
    );
  }

  const labelById = new Map(nodes.map((n) => [n.id, n.label.trim()]));
  const nameOf = (id: string) => labelById.get(id) || autoLabels.get(id) || "Unlabelled person";
  const errorsFirst = [...issues].sort((a, b) => Number(b.severity === "error") - Number(a.severity === "error"));
  const hiddenCount = issues.length - MAX_ROWS;

  return (
    <div className="px-2 pb-2">
      <table className="w-full table-fixed text-[13px] text-left">
        <thead className="text-xs text-muted-foreground">
          <tr className="bg-muted">
            <th className="w-1/2 px-2.5 py-2 font-medium rounded-l-lg">Issue</th>
            <th className="px-2.5 py-2 font-medium">People</th>
            <th className="w-24 px-2.5 py-2 font-medium rounded-r-lg">Severity</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {errorsFirst.slice(0, MAX_ROWS).map((issue) => {
            const people = issue.nodeIds.map(nameOf).join(", ") || "—";
            return (
              <tr key={issue.id}>
                <td className="px-2.5 py-2.5 font-medium text-foreground">{issue.message}</td>
                <td className="px-2.5 py-2.5 text-muted-foreground truncate" title={people}>
                  {people}
                </td>
                <td className="px-2.5 py-2.5">
                  <SeverityPill severity={issue.severity} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hiddenCount > 0 && (
        <p className="px-2 pt-2 text-xs text-muted-foreground">
          {hiddenCount} more. Open the pedigree to see and fix them all.
        </p>
      )}
    </div>
  );
}

function SeverityPill({ severity }: { severity: ValidationIssue["severity"] }) {
  const isError = severity === "error";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${
        isError ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {isError ? "Error" : "Warning"}
    </span>
  );
}

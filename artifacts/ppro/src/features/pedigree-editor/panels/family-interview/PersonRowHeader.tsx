import { PedigreeSymbolGlyph } from "./PedigreeSymbolGlyph";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getInterviewClinicalStatus } from "@/features/pedigree-editor/interview-studio/interview-status";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { formatAgeLabel } from "@/lib/ageFormatting";

function buildSummaryLine(node: PedigreeNode): string {
  const parts: string[] = [];
  if (node.interview?.ageUnknown) parts.push("Age unknown");
  else if (node.age) parts.push(formatAgeLabel(node.age));
  const features = getNodeFeatures(node);
  if (features.length > 0) parts.push(features.map((f) => f.text).join(", "));
  return parts.join(" · ");
}

function PersonStatusBadges({ node, isStatusUnknown }: { node: PedigreeNode; isStatusUnknown: boolean }) {
  return (
    <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
      {node.isPlaceholder && (
        <span className="text-[11px] px-1.5 py-0.5 rounded border border-dashed border-border bg-muted text-muted-foreground">
          not asked yet
        </span>
      )}
      {node.affected && (
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-foreground text-background font-semibold">Affected</span>
      )}
      {isStatusUnknown && !node.isPlaceholder && (
        <span className="text-[11px] px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold">
          Unknown
        </span>
      )}
      {node.deceased && (
        <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-foreground font-medium tabular-nums">
          †{node.age ? ` ${formatAgeLabel(node.age)}` : ""}
        </span>
      )}
    </div>
  );
}

export interface PersonRowHeaderProps {
  node: PedigreeNode;
  roleLabel: string;
  autoLabel?: string;
  isStatusUnknown: boolean;
  onSelect: (nodeId: string) => void;
}

export function PersonRowHeader({ node, roleLabel, autoLabel, isStatusUnknown, onSelect }: PersonRowHeaderProps) {
  const summaryLine = buildSummaryLine(node);
  const clinicalStatus = getInterviewClinicalStatus(node);

  return (
    <button
      type="button"
      data-testid={`family-row-${node.id}`}
      onClick={() => onSelect(node.id)}
      className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
          <span className="text-foreground shrink-0">
            <PedigreeSymbolGlyph
              type={node.type}
              status={clinicalStatus}
              deceased={node.deceased}
              proband={node.proband}
              size={16}
            />
          </span>
          <span className="truncate">{node.label || roleLabel}</span>
          {autoLabel && (
            <span className="text-[11px] font-normal text-muted-foreground tabular-nums">· {autoLabel}</span>
          )}
        </div>
        {summaryLine && <div className="text-[11px] text-muted-foreground truncate pl-6">{summaryLine}</div>}
      </div>
      <PersonStatusBadges node={node} isStatusUnknown={isStatusUnknown} />
    </button>
  );
}

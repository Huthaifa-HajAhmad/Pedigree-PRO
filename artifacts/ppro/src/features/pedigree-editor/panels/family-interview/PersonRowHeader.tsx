import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { formatAgeLabel } from "@/lib/ageFormatting";

function SexGlyph({ type }: { type: PedigreeNode["type"] }) {
  return (
    <svg
      aria-hidden="true"
      width={14}
      height={14}
      viewBox="-8 -8 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      {type === "male" && <rect x={-5.5} y={-5.5} width={11} height={11} rx={0.5} />}
      {type === "female" && <circle cx={0} cy={0} r={5.5} />}
      {type === "sab" && <polygon points="0,-5.5 -5.5,5.5 5.5,5.5" />}
      {(type === "unknown" || type === "pregnancy") && (
        <rect x={-4.8} y={-4.8} width={9.6} height={9.6} rx={0.5} transform="rotate(45)" />
      )}
    </svg>
  );
}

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
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">not asked yet</span>
      )}
      {node.affected && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-semibold">
          Affected
        </span>
      )}
      {isStatusUnknown && !node.isPlaceholder && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
          Unknown
        </span>
      )}
      {node.deceased && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground font-medium">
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

  return (
    <button
      type="button"
      data-testid={`family-row-${node.id}`}
      onClick={() => onSelect(node.id)}
      className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <span className="text-muted-foreground shrink-0">
            <SexGlyph type={node.type} />
          </span>
          <span className="truncate">{node.label || roleLabel}</span>
          {autoLabel && <span className="text-[11px] font-normal text-muted-foreground">· {autoLabel}</span>}
        </div>
        {summaryLine && <div className="text-[11px] text-muted-foreground truncate pl-5">{summaryLine}</div>}
      </div>
      <PersonStatusBadges node={node} isStatusUnknown={isStatusUnknown} />
    </button>
  );
}

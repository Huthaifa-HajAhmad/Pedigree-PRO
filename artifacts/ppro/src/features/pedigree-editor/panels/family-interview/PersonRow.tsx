import { SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import { formatAgeLabel } from "@/lib/ageFormatting";
import { AgeKeypadPopover } from "./AgeKeypadPopover";
import { FeatureChipsEditor, type FamilyFeatureChip } from "./FeatureChipsEditor";
import { MoreDetailsSection } from "./MoreDetailsSection";

export interface PersonRowProps {
  node: PedigreeNode;
  roleLabel: string;
  autoLabel?: string;
  expanded: boolean;
  canvas?: CanvasData;
  partners: PedigreeNode[];
  siblings?: PedigreeNode[];
  parentCount: number;
  familyFeatureChips?: FamilyFeatureChip[];
  rowRef?: (el: HTMLDivElement | null) => void;
  onSelect: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAddSibling: (sourceId: string, sex: "female" | "male") => void;
  onAddChild: (sourceId: string, sex?: PedigreeNode["type"], otherPartnerId?: string) => void;
  onAddPartner: (sourceId: string) => void;
  onAddParents: (sourceId: string) => void;
  onOpenAdvanced: () => void;
  featuresSlot?: ReactNode;
  moreSlot?: ReactNode;
}

const SEX_PILLS: Array<{ value: "male" | "female" | "unknown"; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "unknown", label: "Unknown" },
];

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

export function PersonRow({
  node,
  roleLabel,
  autoLabel,
  expanded,
  canvas,
  partners,
  siblings = [],
  parentCount,
  familyFeatureChips = [],
  rowRef,
  onSelect,
  onUpdateNode,
  onUpdateCanvas,
  onMarkAsTwins,
  onUnmarkTwins,
  onAddSibling,
  onAddChild,
  onAddPartner,
  onAddParents,
  onOpenAdvanced,
  featuresSlot,
  moreSlot,
}: PersonRowProps) {
  const [choosingChildPartner, setChoosingChildPartner] = useState(false);
  const isStatusUnknown = Boolean(node.interview?.statusUnknown) && !node.affected;
  const summaryLine = buildSummaryLine(node);

  const handleChildClick = () => {
    if (partners.length > 1) {
      setChoosingChildPartner((v) => !v);
      return;
    }
    onAddChild(node.id, "unknown", partners[0]?.id);
  };

  return (
    <div
      ref={rowRef}
      data-testid={`person-row-${node.id}`}
      className={`rounded-lg border transition-colors ${
        expanded ? "border-primary bg-primary/5" : "border-border bg-card"
      } ${node.isPlaceholder ? "opacity-75" : ""}`}
    >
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
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-border/60 space-y-2.5">
          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Biological sex">
            {SEX_PILLS.map((pill) => (
              <button
                key={pill.value}
                type="button"
                data-testid={`button-family-sex-${pill.value}`}
                aria-pressed={node.type === pill.value}
                onClick={() => onUpdateNode(node.id, (n) => ({ ...n, type: pill.value, isPlaceholder: false }))}
                className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
                  node.type === pill.value
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border bg-card text-muted-foreground hover:bg-accent"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            aria-label="Person name or label"
            value={node.label}
            placeholder="Name / label (optional)"
            onChange={(e) => onUpdateNode(node.id, (n) => ({ ...n, label: e.target.value, isPlaceholder: false }))}
            className="min-h-[44px] w-full rounded-md border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
          />

          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Clinical status">
            <button
              type="button"
              data-testid="button-family-status-affected"
              aria-pressed={node.affected}
              onClick={() =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  affected: !n.affected,
                  isPlaceholder: false,
                  interview: { ...n.interview, statusUnknown: false },
                }))
              }
              className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
                node.affected
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : "border-border bg-card hover:bg-accent"
              }`}
            >
              Affected
            </button>
            <button
              type="button"
              data-testid="button-family-status-deceased"
              aria-pressed={node.deceased}
              onClick={() => onUpdateNode(node.id, (n) => ({ ...n, deceased: !n.deceased, isPlaceholder: false }))}
              className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
                node.deceased
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card hover:bg-accent"
              }`}
            >
              † Deceased
            </button>
            <button
              type="button"
              data-testid="button-family-status-unknown"
              aria-pressed={isStatusUnknown}
              onClick={() =>
                onUpdateNode(node.id, (n) => {
                  const nextUnknown = !(Boolean(n.interview?.statusUnknown) && !n.affected);
                  return {
                    ...n,
                    affected: false,
                    carrier: false,
                    isPlaceholder: false,
                    interview: { ...n.interview, statusUnknown: nextUnknown },
                  };
                })
              }
              className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
                isStatusUnknown
                  ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold"
                  : "border-border bg-card hover:bg-accent"
              }`}
            >
              Unknown
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => onAddSibling(node.id, "female")}
              className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
            >
              +Sister
            </button>
            <button
              type="button"
              onClick={() => onAddSibling(node.id, "male")}
              className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
            >
              +Brother
            </button>
            <button
              type="button"
              onClick={handleChildClick}
              className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
            >
              +Child
            </button>
            <button
              type="button"
              onClick={() => onAddPartner(node.id)}
              className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
            >
              +Partner
            </button>
            <button
              type="button"
              disabled={parentCount >= 2}
              onClick={() => onAddParents(node.id)}
              className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +Parents
            </button>
          </div>

          {choosingChildPartner && partners.length > 1 && (
            <div className="p-2 rounded-md border border-border bg-muted/40 space-y-1">
              <div className="text-[11px] text-muted-foreground font-medium">Child with which partner?</div>
              <div className="flex flex-wrap gap-1">
                {partners.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setChoosingChildPartner(false);
                      onAddChild(node.id, "unknown", p.id);
                    }}
                    className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs hover:bg-accent"
                  >
                    {p.label || p.type}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setChoosingChildPartner(false);
                    onAddChild(node.id, "unknown");
                  }}
                  className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs hover:bg-accent"
                >
                  New partner
                </button>
              </div>
            </div>
          )}

          <AgeKeypadPopover
            age={node.age ?? ""}
            deceased={node.deceased}
            ageUnknown={Boolean(node.interview?.ageUnknown)}
            onChange={(patch) =>
              onUpdateNode(node.id, (n) => ({
                ...n,
                isPlaceholder: false,
                ...(patch.age !== undefined ? { age: patch.age } : {}),
                ...(patch.deceased !== undefined ? { deceased: patch.deceased } : {}),
                interview: {
                  ...n.interview,
                  ...(patch.ageUnknown !== undefined ? { ageUnknown: patch.ageUnknown } : {}),
                },
              }))
            }
          />

          {featuresSlot ?? (
            <FeatureChipsEditor
              node={node}
              familyFeatureChips={familyFeatureChips}
              onUpdateNode={onUpdateNode}
              onUpdateCanvas={onUpdateCanvas}
            />
          )}

          {moreSlot ?? (
            <MoreDetailsSection
              node={node}
              siblings={siblings}
              partners={partners}
              canvas={canvas}
              onUpdateNode={onUpdateNode}
              onUpdateCanvas={onUpdateCanvas}
              onSelectNode={onSelect}
              onMarkAsTwins={onMarkAsTwins}
              onUnmarkTwins={onUnmarkTwins}
            />
          )}

          <button
            type="button"
            data-testid="button-family-advanced"
            onClick={onOpenAdvanced}
            className="min-h-[44px] w-full flex items-center justify-center gap-2 px-3 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Advanced properties
          </button>
        </div>
      )}
    </div>
  );
}

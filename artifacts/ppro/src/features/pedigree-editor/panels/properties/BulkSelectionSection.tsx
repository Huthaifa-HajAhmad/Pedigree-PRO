import {
  Users,
  Dna,
  LayoutGrid,
  Stethoscope,
  Plus,
  Link2,
  Heart,
  GitBranch,
  Trash2,
  ArrowLeftRight,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Slash,
  Sparkles,
  ArrowUpRight,
  Pin,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { GenotypeField } from "./GenotypeControls";
import { COUPLE_LABELS, formatNodeDisplayName } from "./types";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import type { PedigreeNode, PedigreeEdge, CoupleEdgeType } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLabels } from "@/lib/pedigree-labels";

/**
 * Resolve the two roles for a couple-creating action from the two selected nodes.
 *
 * Guarantees the returned ids are always distinct. The previous implementation
 * could return the same id twice (e.g. unknown + male -> male for both roles),
 * which created a self-loop edge (sourceId === targetId).
 */
export function resolveCouplePair(
  a: Pick<PedigreeNode, "id" | "type">,
  b: Pick<PedigreeNode, "id" | "type">,
): { maleId: string; femaleId: string } {
  const male = a.type === "male" ? a : b.type === "male" ? b : null;
  const female = a.type === "female" ? a : b.type === "female" ? b : null;

  if (male && female) return { maleId: male.id, femaleId: female.id };
  if (male) return { maleId: male.id, femaleId: male.id === a.id ? b.id : a.id };
  if (female) return { maleId: female.id === a.id ? b.id : a.id, femaleId: female.id };
  // Same/unspecified sex on both sides: keep selection order, never collapse to one id.
  return { maleId: a.id, femaleId: b.id };
}

function CoupleEdgeGlyph({ type }: { type: CoupleEdgeType }) {
  return (
    <svg
      aria-hidden="true"
      width={28}
      height={12}
      viewBox="0 0 28 12"
      fill="none"
      stroke="currentColor"
      className="shrink-0"
    >
      <rect x={1} y={3.5} width={5} height={5} strokeWidth={1.3} />
      <circle cx={24.5} cy={6} r={2.5} strokeWidth={1.3} />
      {type === "consanguinity" ? (
        <>
          <line x1={6} y1={4.6} x2={22} y2={4.6} strokeWidth={1.2} />
          <line x1={6} y1={7.4} x2={22} y2={7.4} strokeWidth={1.2} />
        </>
      ) : (
        <line x1={6} y1={6} x2={22} y2={6} strokeWidth={1.3} />
      )}
      {type === "divorced" && (
        <>
          <line x1={12.5} y1={9.5} x2={15.5} y2={2.5} strokeWidth={1.2} />
          <line x1={15.5} y1={9.5} x2={18.5} y2={2.5} strokeWidth={1.2} />
        </>
      )}
      {type === "separated" && <line x1={13} y1={9.5} x2={16} y2={2.5} strokeWidth={1.2} />}
    </svg>
  );
}

function TwinGlyph({ identical }: { identical: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={22}
      height={14}
      viewBox="0 0 22 14"
      fill="none"
      stroke="currentColor"
      className="shrink-0"
    >
      <line x1={11} y1={1} x2={5} y2={11} strokeWidth={1.35} />
      <line x1={11} y1={1} x2={17} y2={11} strokeWidth={1.35} />
      {identical && <line x1={7.5} y1={7.2} x2={14.5} y2={7.2} strokeWidth={1.35} />}
    </svg>
  );
}

export function BulkSelectionSection({
  selectedIds,
  canvasNodes,
  canvasEdges,
  autoLabels: providedAutoLabels,
  onUpdateSelectedNode,
  onBulkUpdate,
  onDeleteSelected,
  onAlignSelected,
  onDistributeSelected,
  onMarkAsTwins,
  onUnmarkTwins,
  onRemoveEdges,
  onUpdateEdgeType,
  onToggleCoupleInverted,
  onCreateCoupleEdge,
  onCreateConsanguinityEdge,
  onCreateCoupleAndChild,
  onCreateParentsForGroup,
}: {
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  autoLabels?: Map<string, string>;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
  onDeleteSelected: () => void;
  onAlignSelected: (axis: "x" | "y") => void;
  onDistributeSelected: (axis: "x" | "y") => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onRemoveEdges?: (edgeIds: string[]) => void;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
  onToggleCoupleInverted?: (edgeId: string) => void;
  onCreateCoupleEdge?: (sourceId: string, targetId: string) => void;
  onCreateConsanguinityEdge?: (sourceId: string, targetId: string) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
  onCreateParentsForGroup?: (nodeIds: string[]) => void;
}) {
  const [genotypeRowsCount, setGenotypeRowsCount] = useState(1);

  const getStatus = (node: PedigreeNode) => (node.affected ? "affected" : node.carrier ? "carrier" : "unaffected");
  const applyStatus = (status: string) => {
    const upd: Partial<PedigreeNode> = {
      affected: status === "affected",
      carrier: status === "carrier",
    };
    if (status !== "affected") {
      upd.shading = undefined;
    }
    if (selectedIds.size === 1) onUpdateSelectedNode(upd);
    else onBulkUpdate(upd);
  };

  const siblingNodes = selectedIds.size >= 2 ? canvasNodes.filter((n) => selectedIds.has(n.id)) : null;
  const areSiblings =
    siblingNodes &&
    siblingNodes.length >= 2 &&
    (() => {
      const getParents = (n: PedigreeNode) =>
        canvasEdges
          .filter((e) => e.type === "parent-child" && e.targetId === n.id)
          .map((e) => e.sourceId)
          .sort()
          .join("|");
      const firstKey = getParents(siblingNodes[0]!);
      if (!firstKey) return false;
      return siblingNodes.every((n) => getParents(n) === firstKey);
    })();
  const hasExistingTwins =
    areSiblings && canvasEdges.some((e) => e.type === "parent-child" && e.twinGroup && selectedIds.has(e.targetId));

  const resolvedAutoLabels = useMemo(
    () => providedAutoLabels ?? computeAutoLabels(canvasNodes, canvasEdges),
    [providedAutoLabels, canvasNodes, canvasEdges],
  );

  const selectedNodes = Array.from(selectedIds)
    .map((id) => canvasNodes.find((n) => n.id === id))
    .filter(Boolean) as PedigreeNode[];

  const subtitleSummary =
    selectedNodes.length === 2
      ? `${formatNodeDisplayName(selectedNodes[0], resolvedAutoLabels.get(selectedNodes[0]!.id))} · ${formatNodeDisplayName(selectedNodes[1], resolvedAutoLabels.get(selectedNodes[1]!.id))}`
      : "Multi-select";

  const inputClass =
    "w-full h-8 bg-muted/25 border border-border/70 rounded-lg px-2.5 text-xs text-foreground placeholder:text-muted-foreground/55 outline-none hover:bg-muted/40 focus:bg-background focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-[background-color,border-color,box-shadow] duration-150";

  return (
    <PanelShell
      key={`bulk-${Array.from(selectedIds).sort().join(",")}`}
      title={`${selectedIds.size} Nodes`}
      subtitle={subtitleSummary}
      icon={<Users className="w-3.5 h-3.5" />}
      width="w-full"
    >
      {/* Existing Couple / Relationship Edits (promoted near top for immediate access) */}
      {(() => {
        const coupleEdges = canvasEdges.filter(
          (e) =>
            (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
            selectedIds.has(e.sourceId) &&
            selectedIds.has(e.targetId),
        );
        if (coupleEdges.length === 0 || !onRemoveEdges) return null;

        const hasChildren = (p1Id: string, p2Id: string) => {
          return canvasNodes.some((child) => {
            const childParents = canvasEdges
              .filter((e) => e.type === "parent-child" && e.targetId === child.id)
              .map((e) => e.sourceId);
            return childParents.includes(p1Id) && childParents.includes(p2Id);
          });
        };

        const coupleHasNoChildren = coupleEdges.some((e) => !hasChildren(e.sourceId, e.targetId));
        const sectionTitle = coupleHasNoChildren ? "Parents" : "Relationship";

        return (
          <PanelSection title={sectionTitle} icon={<Heart className="w-3.5 h-3.5" />} defaultOpen={true}>
            <div className="space-y-3">
              {coupleEdges.map((e) => {
                const srcNode = canvasNodes.find((n) => n.id === e.sourceId);
                const tgtNode = canvasNodes.find((n) => n.id === e.targetId);
                const srcLabel = formatNodeDisplayName(srcNode, resolvedAutoLabels.get(e.sourceId));
                const tgtLabel = formatNodeDisplayName(tgtNode, resolvedAutoLabels.get(e.targetId));
                const noChildren = !hasChildren(e.sourceId, e.targetId);
                return (
                  <div key={e.id} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-muted/35 border border-border/60">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {srcLabel} — {tgtLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveEdges([e.id])}
                        aria-label={`Remove relationship between ${srcLabel} and ${tgtLabel}`}
                        title="Remove relationship"
                        className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-[transform,background-color,color] duration-150 active:scale-[0.94] shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Relationship type">
                      {(["couple", "consanguinity", "divorced", "separated"] as const).map((t) => {
                        const isActive = e.type === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-label={`Set relationship to ${COUPLE_LABELS[t]}`}
                            aria-pressed={isActive}
                            onClick={() => onUpdateEdgeType?.(e.id, t)}
                            className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-lg border text-[10.5px] transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                              isActive
                                ? "border-primary/45 text-primary bg-primary/[0.08] font-semibold shadow-2xs"
                                : "border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/45 hover:text-foreground"
                            }`}
                          >
                            <CoupleEdgeGlyph type={t} />
                            <span>{COUPLE_LABELS[t]}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {noChildren && onCreateCoupleAndChild && (
                        <button
                          type="button"
                          onClick={() => {
                            const { maleId, femaleId } = resolveCouplePair(
                              { id: e.sourceId, type: srcNode?.type ?? "unknown" },
                              { id: e.targetId, type: tgtNode?.type ?? "unknown" },
                            );
                            onCreateCoupleAndChild(maleId, femaleId);
                          }}
                          className="w-full h-8 text-xs font-medium border border-primary/30 bg-primary/[0.05] text-primary hover:bg-primary/10 rounded-lg transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Child
                        </button>
                      )}
                      {selectedIds.size === 2 && onToggleCoupleInverted && (
                        <button
                          type="button"
                          onClick={() => onToggleCoupleInverted(e.id)}
                          className="w-full h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          Flip Partner Order
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </PanelSection>
        );
      })()}

      {/* Add Relationship (when 2 unconnected nodes selected) */}
      {(() => {
        if (selectedIds.size !== 2 || !onCreateCoupleEdge || !onCreateConsanguinityEdge) return null;
        const nodes = canvasNodes.filter((n) => selectedIds.has(n.id));
        if (nodes.length !== 2) return null;
        const a = nodes[0]!;
        const b = nodes[1]!;

        const hasRelEdge = canvasEdges.some(
          (e) =>
            (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
            ((e.sourceId === a.id && e.targetId === b.id) || (e.sourceId === b.id && e.targetId === a.id)),
        );

        const getParents = (id: string): string[] => {
          return canvasEdges.filter((e) => e.type === "parent-child" && e.targetId === id).map((e) => e.sourceId);
        };

        const getAncestors = (id: string, visited = new Set<string>()): Set<string> => {
          const ancestors = new Set<string>();
          const parents = getParents(id);
          for (const p of parents) {
            if (!visited.has(p)) {
              visited.add(p);
              ancestors.add(p);
              const pAncestors = getAncestors(p, visited);
              for (const ans of pAncestors) {
                ancestors.add(ans);
              }
            }
          }
          return ancestors;
        };

        const parentsA = getParents(a.id);
        const parentsB = getParents(b.id);
        const ancestorsA = getAncestors(a.id);
        const ancestorsB = getAncestors(b.id);

        const isDirectParentChild = ancestorsA.has(b.id) || ancestorsB.has(a.id);
        const isSibling = parentsA.length > 0 && parentsB.length > 0 && parentsA.some((p) => parentsB.includes(p));

        let shareAncestor = false;
        for (const ans of ancestorsA) {
          if (ancestorsB.has(ans)) {
            shareAncestor = true;
            break;
          }
        }
        const isGeneticRelative = shareAncestor && !isSibling && !isDirectParentChild;
        const hasNoParents = parentsA.length === 0 && parentsB.length === 0;

        const isBlocked = isDirectParentChild || isSibling;
        if (hasRelEdge || isBlocked) return null;

        const { maleId, femaleId } = resolveCouplePair(a, b);

        return (
          <PanelSection title="Add Relationship" icon={<Link2 className="w-3.5 h-3.5" />} defaultOpen={true}>
            <div className="space-y-2">
              {isGeneticRelative && (
                <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/8 text-amber-700 dark:text-amber-400 text-[11px] leading-relaxed">
                  Genetic relationship detected. Consanguineous link recommended.
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onCreateCoupleEdge(maleId, femaleId)}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <CoupleEdgeGlyph type="couple" />
                  <span>Couple</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCreateConsanguinityEdge(maleId, femaleId)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 text-[11px] font-medium border rounded-lg transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                    isGeneticRelative
                      ? "border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/15"
                      : "border-border/70 bg-muted/25 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }`}
                >
                  <CoupleEdgeGlyph type="consanguinity" />
                  <span>Consang.</span>
                </button>
              </div>

              {onCreateCoupleAndChild && (
                <button
                  type="button"
                  onClick={() => onCreateCoupleAndChild(maleId, femaleId)}
                  className="w-full h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Child
                </button>
              )}

              {hasNoParents && onCreateParentsForGroup && (
                <button
                  type="button"
                  onClick={() => onCreateParentsForGroup([a.id, b.id])}
                  className="w-full h-8 text-xs font-medium border border-primary/35 rounded-lg text-primary bg-primary/[0.06] hover:bg-primary/12 transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Shared Parents
                </button>
              )}
            </div>
          </PanelSection>
        );
      })()}

      {/* Twins */}
      {areSiblings && onMarkAsTwins && onUnmarkTwins && (
        <PanelSection title="Twins" icon={<GitBranch className="w-3.5 h-3.5" />}>
          {hasExistingTwins ? (
            <button
              type="button"
              onClick={() => onUnmarkTwins([...selectedIds])}
              className="w-full h-8 text-xs font-medium border border-destructive/30 bg-destructive/[0.04] rounded-lg text-destructive hover:bg-destructive/12 hover:border-destructive/50 transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              Remove twin marking
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onMarkAsTwins([...selectedIds], "m")}
                className="flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <TwinGlyph identical={true} />
                <span>Identical</span>
              </button>
              <button
                type="button"
                onClick={() => onMarkAsTwins([...selectedIds], "d")}
                className="flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <TwinGlyph identical={false} />
                <span>Fraternal</span>
              </button>
            </div>
          )}
        </PanelSection>
      )}

      {(() => {
        const allDeceased = selectedNodes.length > 0 && selectedNodes.every((n) => n.deceased);
        const allStillbirth = selectedNodes.length > 0 && selectedNodes.every((n) => n.stillbirth);
        const allProband = selectedNodes.length > 0 && selectedNodes.every((n) => n.proband);
        const allPinned = selectedNodes.length > 0 && selectedNodes.every((n) => n.pinned);

        const firstStatus = selectedNodes[0] ? getStatus(selectedNodes[0]) : "";
        const isCommonStatus = selectedNodes.every((n) => getStatus(n) === firstStatus);
        const commonStatus = isCommonStatus ? firstStatus : "";

        const commonCondition = (() => {
          const conds = selectedNodes.map((n) => n.condition).filter(Boolean);
          if (conds.length === 0) return "";
          return conds.every((c) => c === conds[0]) ? conds[0] || "" : "";
        })();

        return (
          <>
            <PanelSection title="Bulk Status" icon={<Dna className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Status (All)
                  </span>
                  <div
                    role="group"
                    aria-label="Bulk clinical status"
                    className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-muted/45 border border-border/60"
                  >
                    {(
                      [
                        { value: "unaffected", label: "Unaffected" },
                        { value: "affected", label: "Affected" },
                        { value: "carrier", label: "Carrier" },
                      ] as const
                    ).map((opt) => {
                      const isActive = commonStatus === opt.value;
                      return (
                        <button
                          type="button"
                          key={opt.value}
                          aria-pressed={isActive}
                          onClick={() => applyStatus(opt.value)}
                          className={`flex items-center justify-center gap-1.5 py-1.5 px-1.5 rounded-md text-[10.5px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] ${
                            isActive
                              ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                              : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/45"
                          }`}
                        >
                          <svg aria-hidden="true" width={10} height={10} viewBox="-6 -6 12 12" className="shrink-0">
                            <circle
                              cx={0}
                              cy={0}
                              r={4.5}
                              fill={opt.value === "affected" ? "currentColor" : "none"}
                              stroke="currentColor"
                              strokeWidth={1.5}
                            />
                            {opt.value === "carrier" && <circle cx={0} cy={0} r={1.8} fill="currentColor" />}
                          </svg>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Flags (All)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        {
                          key: "deceased" as const,
                          label: "Deceased",
                          active: allDeceased,
                          icon: <Slash className="w-3 h-3" />,
                        },
                        {
                          key: "stillbirth" as const,
                          label: "Stillbirth",
                          active: allStillbirth,
                          icon: <Sparkles className="w-3 h-3" />,
                        },
                        {
                          key: "proband" as const,
                          label: "Proband",
                          active: allProband,
                          icon: <ArrowUpRight className="w-3 h-3" />,
                        },
                        {
                          key: "pinned" as const,
                          label: "Pinned",
                          active: allPinned,
                          icon: <Pin className="w-3 h-3" />,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        type="button"
                        key={opt.key}
                        aria-pressed={opt.active}
                        onClick={() => {
                          const nextVal = !opt.active;
                          const updates: Partial<PedigreeNode> = { [opt.key]: nextVal };
                          if (opt.key === "stillbirth" && nextVal) {
                            updates.deceased = true;
                          }
                          onBulkUpdate(updates);
                        }}
                        className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] ${
                          opt.active
                            ? "bg-primary/10 text-primary border-primary/35 shadow-2xs font-semibold"
                            : "bg-muted/25 border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/45"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {opt.icon}
                          {opt.label}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${opt.active ? "bg-primary" : "bg-border"}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </PanelSection>

            <PanelSection title="Align & Distribute" icon={<LayoutGrid className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Align
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAlignSelected("y")}
                      title="Align selected elements horizontally (same row)"
                      className="h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                    >
                      <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />
                      Row
                    </button>
                    <button
                      type="button"
                      onClick={() => onAlignSelected("x")}
                      title="Align selected elements vertically (same column)"
                      className="h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
                    >
                      <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
                      Column
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Distribute (3+ nodes)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDistributeSelected("x")}
                      disabled={selectedIds.size < 3}
                      title="Distribute selected elements horizontally"
                      className="h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <AlignHorizontalSpaceAround className="w-3.5 h-3.5" />
                      Horizontal
                    </button>
                    <button
                      type="button"
                      onClick={() => onDistributeSelected("y")}
                      disabled={selectedIds.size < 3}
                      title="Distribute selected elements vertically"
                      className="h-8 text-xs font-medium border border-border/70 bg-muted/25 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
                      Vertical
                    </button>
                  </div>
                </div>
              </div>
            </PanelSection>

            <PanelSection title="Condition & Genotype" icon={<Stethoscope className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="bulk-condition"
                    className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1"
                  >
                    Condition (All)
                  </label>
                  <input
                    id="bulk-condition"
                    placeholder="e.g. BRCA1, Lynch"
                    aria-label="Condition"
                    defaultValue={commonCondition}
                    key={`cond-${commonCondition}`}
                    className={inputClass}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        onBulkUpdate({ condition: (e.target as HTMLInputElement).value || undefined });
                      }
                    }}
                  />
                  <div className="text-[9.5px] text-muted-foreground/70 mt-1">Press Enter to apply</div>
                </div>

                <div className="border-t border-border/50 pt-3 space-y-3">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                    Genotypes (All)
                  </span>
                  {(() => {
                    const getCommonGenotypeForIndex = (rowIdx: number) => {
                      const vals = selectedNodes
                        .map((n) => {
                          if (rowIdx === 0) return n.genotype;
                          if (rowIdx === 1) return n.genotype2;
                          return n.additionalGenotypes?.[rowIdx - 2];
                        })
                        .map((v) => v || "");
                      return vals.every((v) => v === vals[0]) ? vals[0] || "" : "";
                    };

                    const handleBulkGenotypeChange = (rowIdx: number, val: string) => {
                      onBulkUpdate((node) => {
                        const nodeGenotypes = [
                          node.genotype ?? "",
                          node.genotype2 ?? "",
                          ...(node.additionalGenotypes ?? []),
                        ];
                        while (nodeGenotypes.length <= rowIdx) {
                          nodeGenotypes.push("");
                        }
                        nodeGenotypes[rowIdx] = val;

                        const genotype = nodeGenotypes[0] || undefined;
                        const genotype2 = nodeGenotypes[1] || undefined;
                        const additionalGenotypes =
                          nodeGenotypes.slice(2).filter(Boolean).length > 0 ? nodeGenotypes.slice(2) : undefined;
                        return { genotype, genotype2, additionalGenotypes };
                      });
                    };

                    const handleBulkRemoveRow = (rowIdx: number) => {
                      onBulkUpdate((node) => {
                        const nodeGenotypes = [
                          node.genotype ?? "",
                          node.genotype2 ?? "",
                          ...(node.additionalGenotypes ?? []),
                        ];
                        nodeGenotypes.splice(rowIdx, 1);

                        const genotype = nodeGenotypes[0] || undefined;
                        const genotype2 = nodeGenotypes[1] || undefined;
                        const additionalGenotypes =
                          nodeGenotypes.slice(2).filter(Boolean).length > 0 ? nodeGenotypes.slice(2) : undefined;
                        return { genotype, genotype2, additionalGenotypes };
                      });
                      setGenotypeRowsCount((prev) => Math.max(1, prev - 1));
                    };

                    return (
                      <div className="space-y-3">
                        {Array.from({ length: genotypeRowsCount }).map((_, idx) => {
                          const gVal = getCommonGenotypeForIndex(idx);
                          return (
                            <div key={idx}>
                              <GenotypeField
                                inputId={`bulk-genotype-${idx}`}
                                label={idx === 0 ? "Genotype" : `Row ${idx + 1}`}
                                value={gVal}
                                mode="commit"
                                onChange={(next) => handleBulkGenotypeChange(idx, next)}
                                onAdd={idx === 0 ? () => setGenotypeRowsCount((prev) => prev + 1) : undefined}
                                onRemove={idx > 0 ? () => handleBulkRemoveRow(idx) : undefined}
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </PanelSection>
          </>
        );
      })()}

      {/* Bulk delete */}
      <button
        type="button"
        data-testid="button-bulk-delete"
        onClick={onDeleteSelected}
        className="w-full h-8.5 text-xs font-medium border border-destructive/30 bg-destructive/[0.04] rounded-xl text-destructive hover:bg-destructive/12 hover:border-destructive/50 transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center gap-1.5"
      >
        <Trash2 className="w-3.5 h-3.5" /> Delete {selectedIds.size} Nodes
      </button>
    </PanelShell>
  );
}

import { memo, useMemo, useState } from "react";
import type { SiblingPreview } from "./SpatialHalo";
import { computeCoupleKinshipBadge } from "./interview-batch-mutations";
import { computeNodeInterviewCoverage } from "./interview-status";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { createKinshipEvaluator } from "@/lib/inbreeding";
import { stripPlaceholders } from "@/lib/placeholderFilter";

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

export interface InterviewCanvasOverlayProps {
  canvas: CanvasData;
  familyOffsets: ReadonlyMap<string, number>;
  selectedIds: ReadonlySet<string>;
  mode: "listen" | "sweep" | "summary";
  zoom?: number;
  activeQuestionNodeId?: string | null;
  ghostNodes?: readonly PedigreeNode[];
  ghostEdges?: readonly PedigreeEdge[];
  scrub?: SiblingPreview;
  onOpenCoupleLoom: (partnerAId: string, partnerBId: string) => void;
}

function renderGhostShape(node: PedigreeNode, yOff: number) {
  const half = NODE_SIZE / 2;
  const x = node.x;
  const y = node.y + yOff;
  const common = {
    fill: "hsl(var(--primary) / 0.14)",
    stroke: "hsl(var(--primary))",
    strokeWidth: 1.75,
    strokeDasharray: "5 3",
  };
  if (node.type === "male") {
    return (
      <rect
        key={`ghost-${node.id}`}
        x={x - half}
        y={y - half}
        width={NODE_SIZE}
        height={NODE_SIZE}
        rx={2}
        {...common}
      />
    );
  }
  if (node.type === "female") {
    return <circle key={`ghost-${node.id}`} cx={x} cy={y} r={half} {...common} />;
  }
  return (
    <polygon
      key={`ghost-${node.id}`}
      points={`${x},${y - half} ${x + half},${y} ${x},${y + half} ${x - half},${y}`}
      {...common}
    />
  );
}

/**
 * Renders Living Studio spatial canvas overlays inside the pedigree SVG inside
 * `[data-export-exclude="true"]`: coverage rings, lineage pulse, live ghost
 * previews, couple kinship pills, and sibling previews.
 */
export const InterviewCanvasOverlay = memo(function InterviewCanvasOverlay({
  canvas,
  familyOffsets,
  selectedIds,
  mode,
  zoom = 1,
  activeQuestionNodeId,
  ghostNodes = [],
  ghostEdges = [],
  scrub,
  onOpenCoupleLoom,
}: InterviewCanvasOverlayProps) {
  const [focusedBadgeId, setFocusedBadgeId] = useState<string | null>(null);

  const nodeById = useMemo(() => new Map(canvas.nodes.map((n) => [n.id, n])), [canvas.nodes]);
  const ghostNodeById = useMemo(() => new Map(ghostNodes.map((n) => [n.id, n])), [ghostNodes]);

  const singleSelectedId = selectedIds.size === 1 ? ([...selectedIds][0] ?? null) : null;
  const selectedNode = singleSelectedId ? (nodeById.get(singleSelectedId) ?? null) : null;

  // Build topology-only signature so node dragging (x/y updates) never rebuilds kinship graphs.
  const topologyKey = useMemo(() => {
    const nKey = canvas.nodes.map((n) => `${n.id}:${n.type}:${n.isPlaceholder ? 1 : 0}`).join(";");
    const eKey = canvas.edges.map((e) => `${e.id}:${e.type}:${e.sourceId}->${e.targetId}`).join(";");
    return `${nKey}|${eKey}`;
  }, [canvas.nodes, canvas.edges]);

  const coupleBadgeMeta = useMemo(() => {
    const stripped = stripPlaceholders(canvas.nodes, canvas.edges);
    const evaluator = createKinshipEvaluator(stripped.nodes, stripped.edges, { preStripped: true });
    const seen = new Set<string>();
    const meta: Array<{ edgeId: string; aId: string; bId: string; label: string; isCons: boolean }> = [];

    for (const edge of canvas.edges) {
      if (!COUPLE_TYPES.has(edge.type)) continue;
      const pairKey =
        edge.sourceId < edge.targetId ? `${edge.sourceId}|${edge.targetId}` : `${edge.targetId}|${edge.sourceId}`;
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      const badge = computeCoupleKinshipBadge(canvas, edge.sourceId, edge.targetId, edge.type, evaluator);
      meta.push({
        edgeId: edge.id,
        aId: edge.sourceId,
        bId: edge.targetId,
        label: badge.label,
        isCons: badge.isConsanguineous,
      });
    }
    return meta;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed deliberately by graph topology only
  }, [topologyKey]);

  const coupleBadges = useMemo(() => {
    return coupleBadgeMeta
      .map((m) => {
        const a = nodeById.get(m.aId);
        const b = nodeById.get(m.bId);
        if (!a || !b) return null;
        const ay = a.y + (familyOffsets.get(a.id) ?? 0);
        const by = b.y + (familyOffsets.get(b.id) ?? 0);
        return { ...m, x: (a.x + b.x) / 2, y: (ay + by) / 2 - 28 };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [coupleBadgeMeta, nodeById, familyOffsets]);

  // Place scrub ghosts to the right matching `addInterviewSiblingsBatch`.
  const scrubGhostSiblings = useMemo(() => {
    if (!scrub || !selectedNode) return [];
    const out: PedigreeNode[] = [];
    for (let i = 1; i <= scrub.count; i += 1) {
      out.push({
        id: `scrub_${i}`,
        type: scrub.sex,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "",
        age: "",
        x: selectedNode.x + i * NODE_GAP,
        y: selectedNode.y,
      });
    }
    return out;
  }, [scrub, selectedNode]);

  const sweepPulseEdges = useMemo(() => {
    if (mode !== "sweep" || !activeQuestionNodeId) return [];
    return canvas.edges.filter((e) => e.sourceId === activeQuestionNodeId || e.targetId === activeQuestionNodeId);
  }, [mode, activeQuestionNodeId, canvas.edges]);

  const ringRadius = NODE_SIZE / 2 + 7;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const half = NODE_SIZE / 2;
  const selY = selectedNode ? selectedNode.y + (familyOffsets.get(selectedNode.id) ?? 0) : 0;
  const hitMin = Math.min(52, Math.max(22, 44 * zoom));

  const resolveGhostPoint = (id: string) => {
    const g = ghostNodeById.get(id);
    if (g) return { x: g.x, y: g.y };
    const existing = nodeById.get(id);
    if (!existing) return null;
    return { x: existing.x, y: existing.y + (familyOffsets.get(id) ?? 0) };
  };

  return (
    <g data-export-exclude="true" data-interview-overlay="true">
      {sweepPulseEdges.map((edge) => {
        const s = nodeById.get(edge.sourceId);
        const t = nodeById.get(edge.targetId);
        if (!s || !t) return null;
        return (
          <line
            key={`pulse-${edge.id}`}
            x1={s.x}
            y1={s.y + (familyOffsets.get(s.id) ?? 0)}
            x2={t.x}
            y2={t.y + (familyOffsets.get(t.id) ?? 0)}
            stroke="hsl(var(--primary))"
            strokeWidth={3}
            strokeDasharray="6 4"
            opacity={0.45}
            pointerEvents="none"
          />
        );
      })}

      {canvas.nodes.map((node) => {
        if (node.isPlaceholder) return null;
        const cov = computeNodeInterviewCoverage(node);
        const ny = node.y + (familyOffsets.get(node.id) ?? 0);
        const dashOffset = ringCircumference * (1 - cov.ratio);
        return (
          <g key={`cov-${node.id}`} pointerEvents="none">
            <circle
              cx={node.x}
              cy={ny}
              r={ringRadius}
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth={1.75}
              opacity={0.4}
            />
            {cov.ratio > 0 && (
              <circle
                cx={node.x}
                cy={ny}
                r={ringRadius}
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${node.x} ${ny})`}
              />
            )}
          </g>
        );
      })}

      {(ghostNodes.length > 0 || ghostEdges.length > 0 || scrubGhostSiblings.length > 0) && (
        <g data-interview-ghost="true" data-testid="ghost-preview-layer" pointerEvents="none">
          {ghostEdges.map((edge) => {
            const s = resolveGhostPoint(edge.sourceId);
            const t = resolveGhostPoint(edge.targetId);
            if (!s || !t) return null;
            return (
              <line
                key={`g-edge-${edge.id}`}
                x1={s.x}
                y1={s.y}
                x2={t.x}
                y2={t.y}
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                strokeDasharray="5 4"
                opacity={0.85}
              />
            );
          })}
          {ghostNodes.map((gNode) =>
            renderGhostShape(gNode, nodeById.has(gNode.id) ? (familyOffsets.get(gNode.id) ?? 0) : 0),
          )}
          {scrubGhostSiblings.map((gNode) =>
            renderGhostShape(gNode, selectedNode ? (familyOffsets.get(selectedNode.id) ?? 0) : 0),
          )}
          {scrub && selectedNode && (
            <g transform={`translate(${selectedNode.x}, ${selY - half - 46})`}>
              <rect x={-40} y={-11} width={80} height={22} rx={11} fill="hsl(var(--primary))" />
              <text
                x={0}
                y={3.5}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="hsl(var(--primary-foreground))"
              >
                +{scrub.count}{" "}
                {scrub.sex === "female"
                  ? scrub.count > 1
                    ? "Sisters"
                    : "Sister"
                  : scrub.count > 1
                    ? "Brothers"
                    : "Brother"}
              </text>
            </g>
          )}
        </g>
      )}

      {coupleBadges.map((b) => {
        const width = b.isCons ? 66 : 62;
        const badgeHitW = Math.max(width, hitMin);
        const badgeHitH = Math.max(18, hitMin);
        const isFocused = focusedBadgeId === b.edgeId;
        return (
          <g
            key={`loom-${b.edgeId}`}
            role="button"
            tabIndex={0}
            aria-label={`Couple relationship: ${b.label}`}
            data-testid={`couple-loom-badge-${b.edgeId}`}
            transform={`translate(${b.x}, ${b.y})`}
            style={{ cursor: "pointer", outline: "none" }}
            onFocus={() => setFocusedBadgeId(b.edgeId)}
            onBlur={() => setFocusedBadgeId((prev) => (prev === b.edgeId ? null : prev))}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenCoupleLoom(b.aId, b.bId);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onOpenCoupleLoom(b.aId, b.bId);
              }
            }}
          >
            <rect
              x={-badgeHitW / 2}
              y={-badgeHitH / 2}
              width={badgeHitW}
              height={badgeHitH}
              rx={9}
              fill="transparent"
              stroke="none"
            />
            {isFocused && (
              <rect
                x={-width / 2 - 3}
                y={-12}
                width={width + 6}
                height={24}
                rx={12}
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth={1.5}
                strokeDasharray="3 2"
              />
            )}
            <rect
              x={-width / 2}
              y={-9}
              width={width}
              height={18}
              rx={9}
              fill={b.isCons ? "hsl(var(--primary))" : "hsl(var(--popover))"}
              stroke="hsl(var(--primary))"
              strokeWidth={1.25}
            />
            <text
              x={0}
              y={3.5}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={700}
              fill={b.isCons ? "hsl(var(--primary-foreground))" : "hsl(var(--primary))"}
              style={{ fontFamily: "var(--font-mono, monospace)", userSelect: "none" }}
            >
              {b.label}
            </text>
          </g>
        );
      })}
    </g>
  );
});

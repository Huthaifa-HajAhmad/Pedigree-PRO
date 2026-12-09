import type { ReactNode } from "react";
import { computeAutoLayoutChecked } from "@/lib/auto-layout";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeWizardConfig } from "./types";
import { generateWizardPedigree } from "./generator";

type GeneratedNode = ReturnType<typeof generateWizardPedigree>["nodes"][number];
type GeneratedEdge = ReturnType<typeof generateWizardPedigree>["edges"][number];
type CanvasSettings = ReturnType<typeof useCanvasConfig>["config"];
type PreviewNode = GeneratedNode & { x: number; y: number };

const LINK_CLASS = "stroke-slate-300 dark:stroke-slate-700";

/** Node groups that appear at a later wizard step, matched by part of their id. */
const REVEAL_GROUPS: { ids: string[]; fromStep: number }[] = [
  { ids: ["partner", "son_", "daughter_"], fromStep: 2 },
  { ids: ["father", "mother", "brother_", "sister_"], fromStep: 3 },
  { ids: ["pgf", "pgm", "pat_uncle_", "pat_aunt_"], fromStep: 4 },
  { ids: ["mgf", "mgm", "mat_uncle_", "mat_aunt_"], fromStep: 5 },
];

/** Whether a node is drawn at this step. The proband always shows, and step 1 shows nothing else. */
function isShownAtStep(id: string, step: number): boolean {
  if (id.endsWith("proband")) return true;
  if (step === 1) return false;
  const group = REVEAL_GROUPS.find((g) => g.ids.some((part) => id.includes(part)));
  return group ? step >= group.fromStep : true;
}

/** Lays out the visible nodes with the canvas spacing. Returns null when the layout does not fit the document bounds. */
function layOutPreview(nodes: GeneratedNode[], edges: GeneratedEdge[], settings: CanvasSettings): PreviewNode[] | null {
  const layout = computeAutoLayoutChecked(
    nodes.map((n) => ({ id: n.id, x: 0, y: 0, type: n.type })),
    edges.map((e) => ({ id: e.id, type: e.type, sourceId: e.sourceId, targetId: e.targetId })),
    false,
    { enableCache: false, coupleSpacing: settings.coupleSpacing ?? NODE_GAP },
    undefined,
    settings.documentBounds,
  );
  if (!layout.ok) return null;
  const positions = layout.nodes;
  return nodes.map((n) => {
    const pos = positions.find((p) => p.id === n.id);
    return pos ? { ...n, x: pos.x, y: pos.y } : { ...n, x: 0, y: 0 };
  });
}

/** The box that holds every node, with room for the symbols and captions. */
function previewBounds(nodes: PreviewNode[]) {
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const minX = Math.min(...xs) - 80;
  const maxX = Math.max(...xs) + 80;
  const minY = Math.min(...ys) - 80;
  const maxY = Math.max(...ys) + 120;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/** Horizontal lines that join each couple's two partners. */
function coupleLineElements(edges: GeneratedEdge[], nodes: PreviewNode[]): ReactNode[] {
  return edges
    .filter((e) => e.type === "couple")
    .map((e) => {
      const n1 = nodes.find((n) => n.id === e.sourceId);
      const n2 = nodes.find((n) => n.id === e.targetId);
      if (!n1 || !n2) return null;
      return (
        <line
          key={e.id}
          x1={n1.x}
          y1={n1.y}
          x2={n2.x}
          y2={n2.y}
          className={LINK_CLASS}
          strokeWidth={1.5}
        />
      );
    })
    .filter(Boolean);
}

/** Groups each node's children by its parent set. Parent ids are sorted and joined with "|". */
function childrenByParentKey(nodes: PreviewNode[], edges: GeneratedEdge[]): Map<string, string[]> {
  const parentToChildren = new Map<string, string[]>();
  for (const node of nodes) {
    const pEdges = edges.filter((e) => e.type === "parent-child" && e.targetId === node.id);
    if (pEdges.length > 0) {
      const pKey = pEdges.map((e) => e.sourceId).sort().join("|");
      if (!parentToChildren.has(pKey)) {
        parentToChildren.set(pKey, []);
      }
      parentToChildren.get(pKey)!.push(node.id);
    }
  }
  return parentToChildren;
}

/** Lines for a couple's children: a drop from the midpoint, the sibship bar, then a drop to each child. */
function twoParentLines(p1: PreviewNode, p2: PreviewNode, childNodes: PreviewNode[], key: string): ReactNode[] {
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  const sibshipY = midY + 45;
  const childXs = childNodes.map((c) => c.x);
  const minXBound = Math.min(midX, ...childXs);
  const maxXBound = Math.max(midX, ...childXs);

  const lines: ReactNode[] = [
    <line key={`${key}_mid`} x1={midX} y1={midY} x2={midX} y2={sibshipY} className={LINK_CLASS} strokeWidth={1.5} />,
  ];
  if (maxXBound - minXBound > 1) {
    lines.push(
      <line key={`${key}_bar`} x1={minXBound} y1={sibshipY} x2={maxXBound} y2={sibshipY} className={LINK_CLASS} strokeWidth={1.5} />,
    );
  }
  for (const child of childNodes) {
    lines.push(
      <line key={`${key}_child_${child.id}`} x1={child.x} y1={sibshipY} x2={child.x} y2={child.y} className={LINK_CLASS} strokeWidth={1.5} />,
    );
  }
  return lines;
}

/** Lines from a single parent straight down to each of that parent's children. */
function singleParentLines(parent: PreviewNode, childNodes: PreviewNode[], key: string): ReactNode[] {
  return childNodes.map((child) => (
    <line key={`${key}_${child.id}`} x1={parent.x} y1={parent.y} x2={child.x} y2={child.y} className={LINK_CLASS} strokeWidth={1.5} />
  ));
}

/** All parent-child lines in the preview, one family at a time. */
function parentChildElements(nodes: PreviewNode[], edges: GeneratedEdge[]): ReactNode[] {
  const lines: ReactNode[] = [];
  for (const [pKey, childIds] of childrenByParentKey(nodes, edges)) {
    const parentIds = pKey.split("|");
    const childNodes = nodes.filter((n) => childIds.includes(n.id));
    if (childNodes.length === 0) continue;

    if (parentIds.length === 2) {
      const p1 = nodes.find((n) => n.id === parentIds[0]);
      const p2 = nodes.find((n) => n.id === parentIds[1]);
      if (p1 && p2) lines.push(...twoParentLines(p1, p2, childNodes, pKey));
    } else if (parentIds.length === 1) {
      const p = nodes.find((n) => n.id === parentIds[0]);
      if (p) lines.push(...singleParentLines(p, childNodes, pKey));
    }
  }
  return lines;
}

/** One node's symbol (square, circle or diamond), its proband arrow and its label. */
function PreviewNodeSymbol({ node }: { node: PreviewNode }) {
  const symbolClass = `${node.affected ? "fill-slate-800 dark:fill-slate-200" : "fill-white dark:fill-slate-900"} stroke-slate-800 dark:stroke-slate-200`;
  return (
    <g>
      {node.type === "male" && (
        <rect x={node.x - 14} y={node.y - 14} width={28} height={28} className={symbolClass} strokeWidth={1.75} rx={1.5} />
      )}
      {node.type === "female" && (
        <circle cx={node.x} cy={node.y} r={14} className={symbolClass} strokeWidth={1.75} />
      )}
      {node.type === "unknown" && (
        <polygon
          points={`${node.x},${node.y - 18} ${node.x + 18},${node.y} ${node.x},${node.y + 18} ${node.x - 18},${node.y}`}
          className={symbolClass}
          strokeWidth={1.75}
        />
      )}

      {node.proband && (
        <path
          d={`M ${node.x - 28} ${node.y + 28} L ${node.x - 18} ${node.y + 18}`}
          className="stroke-slate-800 dark:stroke-slate-200 fill-slate-800 dark:fill-slate-200"
          strokeWidth={2}
          markerEnd="url(#prev-arrow)"
        />
      )}

      <text
        x={node.x}
        y={node.y + 28}
        textAnchor="middle"
        fontSize={8.5}
        fontWeight="700"
        className="fill-slate-500 dark:fill-slate-400"
      >
        {node.label}
      </text>
    </g>
  );
}

export function PedigreePreview({ step, config }: { step: number; config: PedigreeWizardConfig }) {
  const { config: canvasConfig } = useCanvasConfig();
  const rawData = generateWizardPedigree(config, "prev_");

  const stepNodes = rawData.nodes.filter((n) => isShownAtStep(n.id, step));
  const stepNodeIds = new Set(stepNodes.map((n) => n.id));
  const edges = rawData.edges.filter((e) => stepNodeIds.has(e.sourceId) && stepNodeIds.has(e.targetId));

  const nodes = layOutPreview(stepNodes, edges, canvasConfig);
  if (!nodes || nodes.length === 0) return null;

  const bounds = previewBounds(nodes);
  const coupleLines = coupleLineElements(edges, nodes);
  const parentChildLines = parentChildElements(nodes, edges);

  return (
    <svg
      viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
      className="w-full h-full max-h-[380px] p-2 select-none text-slate-800 dark:text-slate-200"
    >
      <defs>
        <marker
          id="prev-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" className="fill-slate-800 dark:fill-slate-200" />
        </marker>
      </defs>

      <g>{coupleLines}</g>
      <g>{parentChildLines}</g>

      {nodes.map((n) => (
        <PreviewNodeSymbol key={n.id} node={n} />
      ))}
    </svg>
  );
}

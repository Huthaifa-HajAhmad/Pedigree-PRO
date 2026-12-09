import type { PedigreeNode, PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

interface Edge {
  id: string;
  type: "couple" | "parent-child" | "consanguinity" | "divorced" | "separated";
  sourceId: string;
  targetId: string;
}

interface Canvas {
  nodes: PedigreeNode[];
  edges: Edge[];
  annotations?: PedigreeAnnotation[];
}

interface Point { x: number; y: number }

const W = 160;
const H = 100;
const PAD = 12;
const NEON = "#16a34a";
const BG   = "#f8f9fa";
const LINE = "#94a3b8";
const NODE_FILL = "#ffffff";
const NODE_STROKE = "#334155";
const DECEASED_MARK = "#9ca3af";

// Maps canvas coordinates to thumbnail coordinates, fitting the whole pedigree into the frame.
function makeMapper(nodes: PedigreeNode[]) {
  if (nodes.length === 0) {
    return {
      map: (_x: number, _y: number) => ({ x: W / 2, y: H / 2 }),
      scale: 1
    };
  }
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const minX = Math.min(...xs) - 40;
  const minY = Math.min(...ys) - 40;
  const srcW = Math.max(...xs) + 40 - minX || 1;
  const srcH = Math.max(...ys) + 40 - minY || 1;
  const scale = Math.min((W - PAD * 2) / srcW, (H - PAD * 2) / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const map = (x: number, y: number) => ({
    x: PAD + (W - PAD * 2 - drawW) / 2 + (x - minX) * scale,
    y: PAD + (H - PAD * 2 - drawH) / 2 + (y - minY) * scale,
  });
  return { map, scale };
}

// ---------------------------------------------------------------------------
// SVG shape helpers
// ---------------------------------------------------------------------------
function svgRect(x: number, y: number, s: number, fill: string, stroke: string, sw = 0.8) {
  return `<rect x="${(x - s).toFixed(1)}" y="${(y - s).toFixed(1)}" width="${(s*2).toFixed(1)}" height="${(s*2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function svgCircle(x: number, y: number, r: number, fill: string, stroke: string, sw = 0.8) {
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function svgTriangle(x: number, y: number, s: number, down: boolean, fill: string, stroke: string, sw = 0.8) {
  const pts = down
    ? `${x.toFixed(1)},${(y + s).toFixed(1)} ${(x - s).toFixed(1)},${(y - s * 0.7).toFixed(1)} ${(x + s).toFixed(1)},${(y - s * 0.7).toFixed(1)}`
    : `${x.toFixed(1)},${(y - s).toFixed(1)} ${(x + s).toFixed(1)},${(y + s * 0.7).toFixed(1)} ${(x - s).toFixed(1)},${(y + s * 0.7).toFixed(1)}`;
  return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function svgDiamond(x: number, y: number, s: number, fill: string, stroke: string, sw = 0.8) {
  const pts = `${x.toFixed(1)},${(y - s).toFixed(1)} ${(x + s).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + s).toFixed(1)} ${(x - s).toFixed(1)},${y.toFixed(1)}`;
  return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function svgLine(x1: number, y1: number, x2: number, y2: number, color: string, sw = 0.6) {
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${sw}"/>`;
}

// ---------------------------------------------------------------------------
// Drawing: edges and people
// ---------------------------------------------------------------------------

// The lines for one edge. Couples, divorces and separations are a single line; consanguinity is a double line;
// parent-child links are an elbow down to the child.
function edgeParts(type: Edge["type"], sp: Point, tp: Point, s: number, scale: number): string[] {
  if (type === "couple" || type === "divorced" || type === "separated") {
    return [svgLine(sp.x + s * 0.5, sp.y, tp.x - s * 0.5, tp.y, LINE)];
  }
  if (type === "consanguinity") {
    return [
      svgLine(sp.x + s * 0.5, sp.y - 1.2 * scale, tp.x - s * 0.5, tp.y - 1.2 * scale, LINE, 0.5),
      svgLine(sp.x + s * 0.5, sp.y + 1.2 * scale, tp.x - s * 0.5, tp.y + 1.2 * scale, LINE, 0.5),
    ];
  }
  const dropY = sp.y + s * 0.6 + 4 * scale;
  return [
    svgLine(sp.x, sp.y + s * 0.6, sp.x, dropY, LINE),
    svgLine(sp.x, dropY, tp.x, dropY, LINE),
    svgLine(tp.x, dropY, tp.x, tp.y - s * 0.6, LINE),
  ];
}

// The outline of one person, shaped by their type.
function symbolPart(type: PedigreeNode["type"], x: number, y: number, s: number, fill: string, stroke: string): string {
  if (type === "male") return svgRect(x, y, s, fill, stroke);
  if (type === "female") return svgCircle(x, y, s, fill, stroke);
  if (type === "sab") return svgTriangle(x, y, s, false, fill, stroke);
  // Pregnancy and unknown sex are both diamonds.
  return svgDiamond(x, y, s, fill, stroke);
}

// Fill and outline colours. Affected people are solid green; deceased people get a grey outline.
function coloursOf(node: PedigreeNode): { fill: string; stroke: string } {
  return {
    fill: node.affected ? NEON : node.type === "sab" ? "#e2e8f0" : NODE_FILL,
    stroke: node.affected ? NEON : node.deceased ? DECEASED_MARK : NODE_STROKE,
  };
}

// Everything drawn for one person: the symbol, then the carrier dot, deceased slash and proband arrow.
function nodeParts(node: PedigreeNode, at: Point, s: number, scale: number): string[] {
  const { x, y } = at;
  const { fill, stroke } = coloursOf(node);
  const nodeS = node.stillbirth ? s * 0.65 : s;

  const parts = [symbolPart(node.type, x, y, nodeS, fill, stroke)];
  if (node.carrier && !node.affected) parts.push(svgCircle(x, y, nodeS * 0.28, NEON, "none"));
  if (node.deceased || node.stillbirth) {
    parts.push(svgLine(x - nodeS - 1 * scale, y + nodeS + 1 * scale, x + nodeS + 1 * scale, y - nodeS - 1 * scale, DECEASED_MARK, 0.7));
  }
  if (node.proband) {
    parts.push(`<text x="${(x - nodeS - 3 * scale).toFixed(1)}" y="${(y + 3 * scale).toFixed(1)}" font-family="monospace" font-size="${Math.max(4, 8 * scale)}" fill="${NEON}" text-anchor="end">→</text>`);
  }
  return parts;
}

// ---------------------------------------------------------------------------
// Main thumbnail generator — returns a data-URL string (SVG)
// ---------------------------------------------------------------------------
export function generateThumbnail(canvas: Canvas): string {
  if (canvas.nodes.length === 0) {
    // Empty pedigree — return a placeholder
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${BG}"/><text x="${W/2}" y="${H/2+3}" font-family="monospace" font-size="9" fill="#2A2A2A" text-anchor="middle">empty</text></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }

  const { map, scale } = makeMapper(canvas.nodes);
  const byId = new Map(canvas.nodes.map(n => [n.id, n]));
  // Node half-size: scaled down for larger pedigrees, but kept within a readable range.
  const s = Math.max(2.5, Math.min(9, 14 * scale));

  const parts: string[] = [`<rect width="${W}" height="${H}" fill="${BG}"/>`];
  for (const edge of canvas.edges) {
    const src = byId.get(edge.sourceId);
    const tgt = byId.get(edge.targetId);
    if (!src || !tgt) continue;
    parts.push(...edgeParts(edge.type, map(src.x, src.y), map(tgt.x, tgt.y), s, scale));
  }
  for (const node of canvas.nodes) {
    parts.push(...nodeParts(node, map(node.x, node.y), s, scale));
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export type CustomPathPoint =
  | { x: number; y: number; moveTo?: boolean }
  | { x: number; y: number; curve: { type: "arc"; hR: number; wR: number; stAng: number; swAng: number } };

/** A freeform shape for pptxgenjs. Its points are relative to the shape's top-left corner, (x, y). */
export interface CustomPath {
  x: number;
  y: number;
  w: number;
  h: number;
  points: CustomPathPoint[];
}

interface Pt { x: number; y: number }

type Step =
  | { kind: "move" | "line"; to: Pt }
  | { kind: "arc"; from: Pt; to: Pt; radius: number; sweep: boolean };

const TOKEN = /[MLA]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const MIN_SIZE = 0.01;

// Reads the SVG path commands the canvas draws (M, L and A) into steps in canvas units.
function readSteps(d: string): Step[] {
  const tokens = d.match(TOKEN) ?? [];
  const steps: Step[] = [];
  let cursor: Pt = { x: 0, y: 0 };
  let i = 0;
  const next = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === "M" || cmd === "L") {
      cursor = { x: next(), y: next() };
      steps.push({ kind: cmd === "M" ? "move" : "line", to: cursor });
    } else if (cmd === "A") {
      const radius = next();
      next(); // the second radius: the canvas always draws circles
      next(); // the rotation: always 0
      next(); // the large-arc flag: always 0 for a half circle
      const sweep = next() === 1;
      const to = { x: next(), y: next() };
      steps.push({ kind: "arc", from: cursor, to, radius, sweep });
      cursor = to;
    }
  }
  return steps;
}

// Angle in degrees of `point` around `centre`, in the range [0, 360).
function angleAround(point: Pt, centre: Pt): number {
  const deg = (Math.atan2(point.y - centre.y, point.x - centre.x) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/**
 * Converts SVG path data into a freeform shape for pptxgenjs. It reads M, L and A commands.
 * Each A must be a half circle, which is the only kind the canvas draws for a hop. The shape
 * draws a native arc, so the hop keeps its round shape.
 * `map` moves canvas points onto the slide and must scale both axes by the same amount.
 * `scale` converts canvas radii to slide inches.
 */
export function svgToCustomPath(d: string, map: (x: number, y: number) => Pt, scale: number): CustomPath {
  const steps = readSteps(d);
  const drawn: Array<{ point: Pt; step: Step }> = [];
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const include = (p: Pt) => {
    bounds.minX = Math.min(bounds.minX, p.x);
    bounds.minY = Math.min(bounds.minY, p.y);
    bounds.maxX = Math.max(bounds.maxX, p.x);
    bounds.maxY = Math.max(bounds.maxY, p.y);
  };
  for (const step of steps) {
    const end = map(step.to.x, step.to.y);
    drawn.push({ point: end, step });
    include(end);
    if (step.kind === "arc") {
      // A half circle reaches at most one radius beyond its centre, in each direction.
      const centre = map((step.from.x + step.to.x) / 2, (step.from.y + step.to.y) / 2);
      const r = step.radius * scale;
      include({ x: centre.x - r, y: centre.y - r });
      include({ x: centre.x + r, y: centre.y + r });
    }
  }
  const x = bounds.minX;
  const y = bounds.minY;
  const points = drawn.map(({ point, step }): CustomPathPoint => {
    const rel = { x: point.x - x, y: point.y - y };
    if (step.kind !== "arc") return step.kind === "move" ? { ...rel, moveTo: true } : rel;
    const centre = map((step.from.x + step.to.x) / 2, (step.from.y + step.to.y) / 2);
    const r = step.radius * scale;
    const stAng = angleAround(map(step.from.x, step.from.y), centre);
    return { ...rel, curve: { type: "arc", hR: r, wR: r, stAng, swAng: step.sweep ? 180 : -180 } };
  });
  return {
    x,
    y,
    w: Math.max(MIN_SIZE, bounds.maxX - bounds.minX),
    h: Math.max(MIN_SIZE, bounds.maxY - bounds.minY),
    points,
  };
}

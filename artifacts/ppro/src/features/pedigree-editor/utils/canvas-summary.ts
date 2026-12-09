import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID } from "@/features/pedigree-editor/canvas/types";

export interface LegendEntry {
  key: string;
  label: string;
}

// The kinds of person: sex, pregnancy, lost pregnancies and stillbirths.
function personTypeEntries(nodes: PedigreeNode[]): LegendEntry[] {
  const nodeTypes = new Set(nodes.map(n => n.type));
  const list: LegendEntry[] = [];
  if (nodeTypes.has("male")) list.push({ key: "male", label: "Male" });
  if (nodeTypes.has("female")) list.push({ key: "female", label: "Female" });
  if (nodeTypes.has("unknown")) list.push({ key: "unknown", label: "Unknown sex" });
  if (nodeTypes.has("pregnancy")) list.push({ key: "pregnancy", label: "Pregnancy" });
  if (nodeTypes.has("sab")) list.push({ key: "sab", label: "Spontaneous Abortion (SAB)" });
  if (nodes.some(n => n.stillbirth)) list.push({ key: "stillbirth", label: "Stillbirth (SB)" });
  return list;
}

// The status marks that a person can carry: affected, carrier, not examined, deceased and proband.
function personStatusEntries(nodes: PedigreeNode[]): LegendEntry[] {
  const list: LegendEntry[] = [];
  if (nodes.some(n => n.affected && (!n.shading || n.shading === "solid") && !n.condition)) {
    list.push({ key: "affected", label: "Affected" });
  }
  if (nodes.some(n => n.carrier && !n.affected)) list.push({ key: "carrier", label: "Carrier" });
  if (nodes.some(n => n.phenotypeStatus === "unknown")) list.push({ key: "phenotype-unknown", label: "Not examined (?)" });
  if (nodes.some(n => n.deceased)) list.push({ key: "deceased", label: "Deceased" });
  if (nodes.some(n => n.proband)) list.push({ key: "proband", label: "Proband" });
  return list;
}

// One row per shading style. The first condition name given for a style is its label; without one it reads "...".
function shadingEntries(nodes: PedigreeNode[]): LegendEntry[] {
  const shadingLabels = new Map<string, string>();
  nodes.forEach((n) => {
    if (n.shading) {
      if (n.shading === "solid" && !n.condition) return;
      const cond = n.condition || "";
      if (cond) {
        shadingLabels.set(n.shading, cond);
      } else if (!shadingLabels.has(n.shading)) {
        shadingLabels.set(n.shading, "...");
      }
    }
  });
  return Array.from(shadingLabels, ([shadingKey, label]) => ({ key: `shading-${shadingKey}`, label }));
}

/** The legend rows for the kinds of people and links that appear on this canvas. */
export function buildLegendEntries(nodes: PedigreeNode[], edges: PedigreeEdge[]): LegendEntry[] {
  const linkEntries: LegendEntry[] = edges.some(e => e.type === "consanguinity")
    ? [{ key: "consanguinity", label: "Consanguineous union" }]
    : [];
  return [...personTypeEntries(nodes), ...personStatusEntries(nodes), ...linkEntries, ...shadingEntries(nodes)];
}

/** Ids of the people whose label, auto-label, condition or notes contain the search text. */
export function findSearchMatches(nodes: PedigreeNode[], query: string, autoLabels: ReadonlyMap<string, string>): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return nodes
    .filter((n) => {
      const autoLabel = autoLabels.get(n.id) ?? "";
      return (
        (n.label && n.label.toLowerCase().includes(q)) ||
        autoLabel.toLowerCase().includes(q) ||
        (n.condition && n.condition.toLowerCase().includes(q)) ||
        (n.notes && n.notes.toLowerCase().includes(q))
      );
    })
    .map((n) => n.id);
}

/** The generation rows that have at least one person on them, from top to bottom. */
export function visibleGenerationRows(nodes: PedigreeNode[]): number[] {
  const rows = new Set<number>();
  for (const n of nodes) {
    rows.add(Math.round(n.y / GEN_GRID) * GEN_GRID);
  }
  return Array.from(rows).sort((a, b) => a - b);
}

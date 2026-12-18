import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { parseCanvas } from "@/features/pedigree-editor/utils/helpers";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";
import { computeAutoLabels, toRoman } from "@/lib/pedigree-labels";

export interface GenerationCount {
  /** Roman numeral, as written on the chart. */
  name: string;
  total: number;
  affected: number;
}

export interface ProbandSummary {
  name: string;
  facts: string[];
  condition: string | null;
}

export interface PedigreeOverview {
  canvas: CanvasData;
  autoLabels: Map<string, string>;
  /**
   * Everyone recorded in the chart, oldest generation first, then left to right. Relatives the interview drew
   * but has not asked about yet are left out, as in exports and risk calculations.
   */
  people: PedigreeNode[];
  affectedCount: number;
  generations: GenerationCount[];
  /** The person the family was first seen for, when one is marked. */
  proband: ProbandSummary | null;
}

const SEX_LABELS: Record<PedigreeNode["type"], string> = {
  male: "Male",
  female: "Female",
  unknown: "Sex not recorded",
  pregnancy: "Pregnancy",
  sab: "Pregnancy loss",
};

function describeProband(node: PedigreeNode, autoLabels: Map<string, string>): ProbandSummary {
  const facts = [SEX_LABELS[node.type]];
  if (node.age.trim()) facts.push(`Age ${node.age.trim()}`);
  if (node.affected) facts.push("Affected");
  if (node.carrier) facts.push("Carrier");
  if (node.deceased) facts.push("Deceased");
  return {
    name: node.label.trim() || autoLabels.get(node.id) || "Unlabelled person",
    facts,
    condition: node.condition?.trim() || null,
  };
}

/** Reads a saved chart once and collects everything the dashboard shows about it. */
export function buildPedigreeOverview(canvasData: string | null): PedigreeOverview {
  const canvas = parseCanvas(canvasData);
  const autoLabels = computeAutoLabels(canvas.nodes, canvas.edges);

  // Labels look like "II:3": the part before the colon is the generation.
  const generationOf = (n: PedigreeNode) => autoLabels.get(n.id)?.split(":")[0] ?? "";
  const generations: GenerationCount[] = [];
  const people: PedigreeNode[] = [];
  const unasked = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  const recorded = canvas.nodes.filter((n) => !unasked.has(n.id));
  // A generation can be empty when only its unasked relatives are drawn, so skip it and keep counting.
  for (let i = 1; people.length < recorded.length && i <= canvas.nodes.length; i++) {
    const name = toRoman(i);
    const members = recorded.filter((n) => generationOf(n) === name).sort((a, b) => a.x - b.x);
    if (members.length === 0) continue;
    people.push(...members);
    generations.push({ name, total: members.length, affected: members.filter((n) => n.affected).length });
  }

  const proband = canvas.nodes.find((n) => n.proband);
  return {
    canvas,
    autoLabels,
    people,
    affectedCount: people.filter((n) => n.affected).length,
    generations,
    proband: proband ? describeProband(proband, autoLabels) : null,
  };
}

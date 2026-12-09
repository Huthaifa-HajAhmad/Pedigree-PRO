import { computeAutoLayoutChecked } from "./auto-layout";
import type { CanvasData, ExtendedIndividual, Individual, ImportLayoutOptions, ParseResult } from "./import-types";
import { validatePedigree } from "./validate-pedigree";
import type { ValidationIssue, ValidationResult } from "./validate-types";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";

function buildNodes(individuals: Individual[]): PedigreeNode[] {
  return individuals.map((ind, idx) => {
    const ext = ind as ExtendedIndividual;
    const nodeType: PedigreeNode["type"] = ext.type === "sab" ? "sab" : ind.sex;
    return {
      id: `n_${ind.rawId}_${idx}`,
      type: nodeType,
      affected: ind.affected,
      ...(ind.phenotypeStatus ? { phenotypeStatus: ind.phenotypeStatus } : {}),
      ...(ind.affected && ind.affectedLevel > 0 ? { affectedLevel: ind.affectedLevel } : {}),
      carrier: false,
      deceased: ext.deceased ?? false,
      proband: ext.proband ?? false,
      adopted: ext.adopted ?? false,
      label: ind.name || ind.rawId,
      age: ind.age,
      notes: ext.notes || undefined,
      x: 100 + idx * 120,
      y: 100,
    };
  });
}

interface CouplePair {
  fatherId: string;
  motherId: string;
  fatherGroup: string | null;
  motherGroup: string | null;
}

/** A key for an unordered pair of parent ids, so the same couple gets the same key in either order. */
function coupleKey(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

/** The consanguinity group of a person, or null when they have none. */
function groupOf(byRawId: Map<string, ExtendedIndividual>, rawId: string): string | null {
  return byRawId.get(rawId)?.consanguinityGroup ?? null;
}

/** One entry per pair of parents who both appear in the file. The first child seen for a pair sets the entry. */
function collectCouples(
  individuals: Individual[],
  rawToNode: Map<string, string>,
  byRawId: Map<string, ExtendedIndividual>,
): Map<string, CouplePair> {
  const coupleKeys = new Map<string, CouplePair>();
  for (const ind of individuals) {
    if (ind.fatherId && ind.motherId && rawToNode.has(ind.fatherId) && rawToNode.has(ind.motherId)) {
      const key = coupleKey(ind.fatherId, ind.motherId);
      if (!coupleKeys.has(key)) {
        coupleKeys.set(key, {
          fatherId: ind.fatherId,
          motherId: ind.motherId,
          fatherGroup: groupOf(byRawId, ind.fatherId),
          motherGroup: groupOf(byRawId, ind.motherId),
        });
      }
    }
  }
  return coupleKeys;
}

/** One couple edge per pair of parents. The edge is "consanguinity" when both parents share a group. */
function coupleEdges(
  individuals: Individual[],
  rawToNode: Map<string, string>,
  byRawId: Map<string, ExtendedIndividual>,
): PedigreeEdge[] {
  const coupleKeys = collectCouples(individuals, rawToNode, byRawId);
  return [...coupleKeys.values()].map((couple, idx): PedigreeEdge => {
    const isConsang = !!(couple.fatherGroup && couple.motherGroup && couple.fatherGroup === couple.motherGroup);
    return {
      id: `e_couple_${idx}`,
      type: isConsang ? "consanguinity" : "couple",
      sourceId: rawToNode.get(couple.fatherId)!,
      targetId: rawToNode.get(couple.motherId)!,
    };
  });
}

/** Two parent-child edges per child (father to child, and mother to child). Ids continue after the couple edges. */
function parentChildEdges(individuals: Individual[], rawToNode: Map<string, string>, firstIdx: number): PedigreeEdge[] {
  const edges: PedigreeEdge[] = [];
  let edgeIdx = firstIdx;
  // The renderer detects same-targetId edges and routes them through the couple bar midpoint.
  for (const ind of individuals) {
    const ext = ind as ExtendedIndividual;
    const twinProps = {
      ...(ext.twinGroup ? { twinGroup: ext.twinGroup } : {}),
      ...(ext.twinType ? { twinType: ext.twinType } : {}),
    };
    if (ind.fatherId && rawToNode.has(ind.fatherId)) {
      edges.push({
        id: `e_pc_${edgeIdx++}`,
        type: "parent-child",
        sourceId: rawToNode.get(ind.fatherId)!,
        targetId: rawToNode.get(ind.rawId)!,
        ...twinProps,
      });
    }
    if (ind.motherId && rawToNode.has(ind.motherId)) {
      edges.push({
        id: `e_pc_${edgeIdx++}`,
        type: "parent-child",
        sourceId: rawToNode.get(ind.motherId)!,
        targetId: rawToNode.get(ind.rawId)!,
        ...twinProps,
      });
    }
  }
  return edges;
}

/** The warning text for one validation issue, saying whether the person or link was dropped or kept. */
function describeValidationIssue(issue: ValidationIssue, validation: ValidationResult): string {
  const text = `${issue.message}. ${issue.detail ?? ""}`;
  if (issue.severity !== "error") return `Validation warning: ${text}`;
  const droppedEdge = issue.edgeIds.some((id) => validation.invalidEdgeIds.has(id));
  const droppedNode = issue.nodeIds.some((id) => validation.invalidNodeIds.has(id));
  if (droppedEdge && droppedNode) return `Dropped invalid structure: ${text}`;
  if (droppedEdge) return `Dropped edge: ${text}`;
  if (droppedNode) return `Dropped node: ${text}`;
  return `Warned (kept): ${text}`;
}

/** Keeps people who still have a link, and everyone who never had one. Drops people tied to a validation error. */
function dropBrokenNodes(nodes: PedigreeNode[], edges: PedigreeEdge[], cleanEdges: PedigreeEdge[], validation: ValidationResult): PedigreeNode[] {
  const originalConnectedNodeIds = new Set<string>();
  for (const e of edges) {
    originalConnectedNodeIds.add(e.sourceId);
    originalConnectedNodeIds.add(e.targetId);
  }
  const cleanConnectedNodeIds = new Set<string>();
  for (const e of cleanEdges) {
    cleanConnectedNodeIds.add(e.sourceId);
    cleanConnectedNodeIds.add(e.targetId);
  }
  const errorNodeIds = new Set<string>(
    validation.issues
      .filter((i) => i.severity === "error")
      .flatMap((i) => i.nodeIds || []),
  );
  return nodes.filter((n) => {
    // Drop nodes associated with validation errors
    if (errorNodeIds.has(n.id)) return false;
    // Drop nodes that became orphaned/disconnected because their edges were dropped
    if (originalConnectedNodeIds.has(n.id) && !cleanConnectedNodeIds.has(n.id)) return false;
    return true;
  });
}

/** Runs the auto-layout. If it fails, keeps the file's positions and adds a warning. */
function arrangeNodes(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  warnings: string[],
  layoutOptions: ImportLayoutOptions | undefined,
): CanvasData {
  const arranged = computeAutoLayoutChecked(nodes, edges, false,
    { coupleSpacing: layoutOptions?.coupleSpacing ?? NODE_GAP }, undefined, layoutOptions?.documentBounds);
  if (!arranged.ok) {
    // Keep the positions from the file so the import still succeeds. The user can then arrange by hand.
    warnings.push("Could not arrange the imported pedigree, so it keeps the positions from the file. Check the document size in Settings, then use Arrange.");
    return { nodes, edges };
  }
  return { nodes: arranged.nodes as PedigreeNode[], edges };
}

/** Builds the pedigree canvas from the people read from a file. Problems are added to `warnings`. */
function toCanvasData(individuals: Individual[], warnings: string[], layoutOptions: ImportLayoutOptions | undefined): CanvasData {
  const nodes = buildNodes(individuals);
  const rawToNode = new Map(individuals.map((ind, idx) => [ind.rawId, `n_${ind.rawId}_${idx}`]));
  const byRawId = new Map(individuals.map((i) => [i.rawId, i as ExtendedIndividual]));
  const couples = coupleEdges(individuals, rawToNode, byRawId);
  const edges = [...couples, ...parentChildEdges(individuals, rawToNode, couples.length)];

  const validation = validatePedigree({ nodes, edges });
  for (const issue of validation.issues) warnings.push(describeValidationIssue(issue, validation));

  const cleanEdges = edges.filter((e) => !validation.invalidEdgeIds.has(e.id));
  const cleanNodes = dropBrokenNodes(nodes, edges, cleanEdges, validation);
  const finalEdges = cleanEdges.filter(
    (e) =>
      cleanNodes.some((n) => n.id === e.sourceId) &&
      cleanNodes.some((n) => n.id === e.targetId),
  );
  return arrangeNodes(cleanNodes, finalEdges, warnings, layoutOptions);
}

/** A result for a file that cannot be read as a pedigree: no people and one warning. */
export function rejectedFile(filename: string, warning: string): ParseResult {
  return { canvasData: { nodes: [], edges: [] }, suggestedTitle: filename, familyIds: [], warnings: [warning] };
}

/**
 * Turns the people read from a file into a ParseResult. Every parser ends with this step,
 * so the suggested title and family list are built the same way for every format.
 */
export function buildParseResult(
  individuals: Individual[],
  familyIds: Set<string>,
  filename: string,
  warnings: string[],
  layoutOptions: ImportLayoutOptions | undefined,
): ParseResult {
  const familyIdList = Array.from(familyIds);
  const suggestedTitle = familyIdList.length > 0
    ? `${familyIdList.slice(0, 2).join(", ")} — imported from ${filename}`
    : `Pedigree imported from ${filename}`;
  return {
    canvasData: toCanvasData(individuals, warnings, layoutOptions),
    suggestedTitle,
    familyIds: familyIdList,
    warnings,
  };
}

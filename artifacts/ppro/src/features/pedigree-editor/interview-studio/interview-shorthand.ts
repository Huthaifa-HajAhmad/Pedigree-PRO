import { addInterviewSiblingsBatch, markUnaskedSiblingsUnaffected } from "./interview-batch-mutations";
import { applyInterviewClinicalStatus, deriveRoleLabelMap } from "./interview-status";
import type { CanvasData, PedigreeEdge, PedigreeFeature, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import {
  tryApplyCoupleRelationship,
  type CoupleRelationshipKind,
} from "@/features/pedigree-editor/utils/consanguinity-builder";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";
import { addInterviewChild, nextInterviewId } from "@/features/pedigree-editor/utils/interview-mutations";
import { getHpoMetadata, searchHpoTerms } from "@/lib/hpo-search";

export interface ParsedShorthandOps {
  sisters: number;
  brothers: number;
  daughters: number;
  sons: number;
  status?: "affected" | "unaffected" | "unknown";
  deceased?: boolean;
  age?: string;
  clearSibs: boolean;
  consanguinityKind?: CoupleRelationshipKind;
  consanguinityTarget?: "parents" | "self";
  features: Array<{ text: string; hpoId?: string }>;
  unrecognized: string[];
}

export interface ShorthandPreviewResult {
  hasCommands: boolean;
  summary: string;
  unrecognized: string[];
  nextCanvas: CanvasData;
  selectedId: string;
  ghostNodes: PedigreeNode[];
  ghostEdges: PedigreeEdge[];
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

const COMMON_CLINICAL_TERMS = new Set([
  "seizure",
  "seizures",
  "epilepsy",
  "ataxia",
  "myopia",
  "progressive myopia",
  "deafness",
  "hearing loss",
  "diabetes",
  "cancer",
  "breast cancer",
  "cardiomyopathy",
  "autism",
  "cataract",
  "migraine",
  "stroke",
  "intellectual disability",
  "developmental delay",
]);

function titleCase(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function resolveHpoMatch(trimmed: string): { text: string; hpoId?: string } | null {
  if (!getHpoMetadata()) return null;
  const lower = trimmed.toLowerCase();
  const hits = searchHpoTerms(trimmed, 5);
  for (const hit of hits) {
    if (hit.text.toLowerCase() === lower || hit.matchedSynonym?.toLowerCase() === lower) {
      return { text: hit.text, hpoId: hit.hpoId };
    }
  }
  return null;
}

function resolveExplicitFeature(rawText: string): { text: string; hpoId?: string } | null {
  const trimmed = rawText.trim();
  if (trimmed.length < 2 || !/[a-z]/i.test(trimmed)) return null;
  return resolveHpoMatch(trimmed) ?? { text: titleCase(trimmed) };
}

function tryMatchKnownFeature(rawText: string): { text: string; hpoId?: string } | null {
  const trimmed = rawText.trim();
  if (trimmed.length < 3 || !/[a-z]/i.test(trimmed)) return null;
  const hpoHit = resolveHpoMatch(trimmed);
  if (hpoHit) return hpoHit;
  if (COMMON_CLINICAL_TERMS.has(trimmed.toLowerCase())) {
    return { text: titleCase(trimmed) };
  }
  return null;
}

/**
 * Deterministic 100% offline parser for fast clinical shorthand lines such as
 * `"3sis 1bro"`, `"aff seizure 6y"`, `"d.64"`, `"parents 1c"`, `"sibs healthy"`.
 * Unknown tokens are surfaced as unrecognized rather than polluted into features.
 * Never logs or transmits clinical text.
 */
export function parseInterviewShorthand(raw: string): ParsedShorthandOps {
  let remaining = raw.trim();
  const ops: ParsedShorthandOps = {
    sisters: 0,
    brothers: 0,
    daughters: 0,
    sons: 0,
    clearSibs: false,
    features: [],
    unrecognized: [],
  };

  if (!remaining) return ops;

  // 0. Explicitly quoted clinical features ("...")
  remaining = remaining.replace(/"([^"]+)"/g, (_, quoted: string) => {
    const feat = resolveExplicitFeature(quoted);
    if (feat) ops.features.push(feat);
    return " ";
  });

  // 1. Consanguinity shortcuts (preserve whether caller scoped `parents` vs `self`)
  const consangMatchers: Array<{ re: RegExp; globalRe: RegExp; kind: CoupleRelationshipKind }> = [
    {
      re: /\b(parents?\s+)?(?:double\s+first(?:\s+cousins?)?|d1c)\b/i,
      globalRe: /\b(?:parents?\s+)?(?:double\s+first(?:\s+cousins?)?|d1c)\b/gi,
      kind: "double_first_cousins",
    },
    {
      re: /\b(parents?\s+)?(?:2nd\s+cousins?|second\s+cousins?|2c)\b/i,
      globalRe: /\b(?:parents?\s+)?(?:2nd\s+cousins?|second\s+cousins?|2c)\b/gi,
      kind: "second_cousins",
    },
    {
      re: /\b(parents?\s+)?(?:1st\s+cousins?|first\s+cousins?|1c)\b/i,
      globalRe: /\b(?:parents?\s+)?(?:1st\s+cousins?|first\s+cousins?|1c)\b/gi,
      kind: "first_cousins",
    },
  ];
  for (const matcher of consangMatchers) {
    const m = remaining.match(matcher.re);
    if (m) {
      ops.consanguinityKind = matcher.kind;
      ops.consanguinityTarget = m[1] ? "parents" : "self";
      remaining = remaining.replace(matcher.globalRe, " ");
      break;
    }
  }

  // 2. Sibship clear wave
  if (/\b(?:sibs?\s+(?:healthy|clear|unaff(?:ected)?)|clear\s+sibs?)\b/i.test(remaining)) {
    ops.clearSibs = true;
    remaining = remaining.replace(/\b(?:sibs?\s+(?:healthy|clear|unaff(?:ected)?)|clear\s+sibs?)\b/gi, " ");
  }

  // 3. Relative counts
  remaining = remaining.replace(/\b([1-8])\s*(?:sisters?|sis|s)\b/gi, (_, n: string) => {
    ops.sisters = Math.min(8, ops.sisters + Number(n));
    return " ";
  });
  remaining = remaining.replace(/\b([1-8])\s*(?:brothers?|bro|b)\b/gi, (_, n: string) => {
    ops.brothers = Math.min(8, ops.brothers + Number(n));
    return " ";
  });
  remaining = remaining.replace(/\b([1-8])\s*(?:daughters?|dau)\b/gi, (_, n: string) => {
    ops.daughters = Math.min(8, ops.daughters + Number(n));
    return " ";
  });
  remaining = remaining.replace(/\b([1-8])\s*(?:sons?)\b/gi, (_, n: string) => {
    ops.sons = Math.min(8, ops.sons + Number(n));
    return " ";
  });

  // 4. Clinical status
  if (/\b(?:aff|affected)\b/i.test(remaining)) {
    ops.status = "affected";
    remaining = remaining.replace(/\b(?:aff|affected)\b/gi, " ");
  } else if (/\b(?:unaff|unaffected|healthy|clear)\b/i.test(remaining)) {
    ops.status = "unaffected";
    remaining = remaining.replace(/\b(?:unaff|unaffected|healthy|clear)\b/gi, " ");
  } else if (/\b(?:unk|unknown)\b/i.test(remaining) || /(?:^|\s)\?(?:\s|$)/.test(remaining)) {
    ops.status = "unknown";
    remaining = remaining.replace(/\b(?:unk|unknown)\b/gi, " ").replace(/(?:^|\s)\?(?:\s|$)/g, " ");
  }

  // 5. Vital status and age
  const deathAgeMatch = remaining.match(/\bd\.?\s*(\d{1,3})\b/i);
  if (deathAgeMatch) {
    ops.deceased = true;
    ops.age = `d. ${deathAgeMatch[1]}`;
    remaining = remaining.replace(/\bd\.?\s*(\d{1,3})\b/gi, " ");
  } else {
    if (/\b(?:dec|deceased|dead)\b/i.test(remaining)) {
      ops.deceased = true;
      remaining = remaining.replace(/\b(?:dec|deceased|dead)\b/gi, " ");
    }
    const approxMatch = remaining.match(/~(\d{1,3})\b/);
    const decadeMatch = remaining.match(/\b([1-9]0s)\b/i);
    const yearsMatch = remaining.match(/\b(\d{1,3})\s*(?:y|yrs?|yo)\b/i);
    if (approxMatch) {
      ops.age = `~${approxMatch[1]}`;
      remaining = remaining.replace(/~(\d{1,3})\b/g, " ");
    } else if (decadeMatch) {
      ops.age = decadeMatch[1]!.toLowerCase();
      remaining = remaining.replace(/\b([1-9]0s)\b/gi, " ");
    } else if (yearsMatch) {
      ops.age = yearsMatch[1]!;
      remaining = remaining.replace(/\b(\d{1,3})\s*(?:y|yrs?|yo)\b/gi, " ");
    }
  }

  // 6. Explicit (+feature) chunks first, then exact HPO / known clinical terms vs unrecognized tokens
  remaining = remaining.replace(/\+([^,;+]+)/g, (_, rawExplicit: string) => {
    const feat = resolveExplicitFeature(rawExplicit);
    if (feat) ops.features.push(feat);
    else if (rawExplicit.trim()) ops.unrecognized.push(`+${rawExplicit.trim()}`);
    return " ";
  });

  const chunks = remaining
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const chunk of chunks) {
    const matched = tryMatchKnownFeature(chunk);
    if (matched) {
      ops.features.push(matched);
    } else {
      ops.unrecognized.push(chunk);
    }
  }

  return ops;
}

function findCoupleForShorthand(
  canvas: CanvasData,
  targetId: string,
  target: "parents" | "self",
): [string, string] | null {
  if (target === "parents") {
    const parentIds = canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === targetId)
      .map((e) => e.sourceId);
    return parentIds.length === 2 ? [parentIds[0]!, parentIds[1]!] : null;
  }

  const activeCouple = canvas.edges.find(
    (e) => COUPLE_TYPES.has(e.type) && (e.sourceId === targetId || e.targetId === targetId),
  );
  return activeCouple ? [activeCouple.sourceId, activeCouple.targetId] : null;
}

/**
 * Evaluates a shorthand command against `canvas`, producing the updated `nextCanvas`,
 * concise structural summary, and live `ghostNodes`/`ghostEdges` for preview rendering.
 */
export function previewInterviewShorthand(
  canvas: CanvasData,
  activeNodeId: string,
  raw: string,
): ShorthandPreviewResult {
  const ops = parseInterviewShorthand(raw);
  const hasCommands =
    ops.sisters > 0 ||
    ops.brothers > 0 ||
    ops.daughters > 0 ||
    ops.sons > 0 ||
    Boolean(ops.status) ||
    Boolean(ops.deceased) ||
    Boolean(ops.age) ||
    ops.clearSibs ||
    Boolean(ops.consanguinityKind) ||
    ops.features.length > 0;

  if (!hasCommands || canvas.nodes.length === 0) {
    return {
      hasCommands: false,
      summary: "",
      unrecognized: ops.unrecognized,
      nextCanvas: canvas,
      selectedId: activeNodeId,
      ghostNodes: [],
      ghostEdges: [],
    };
  }

  let working = canvas;
  const targetId = working.nodes.some((n) => n.id === activeNodeId) ? activeNodeId : working.nodes[0]!.id;
  let nextSelectedId = targetId;
  const summaryParts: string[] = [];
  const unrecognized = [...ops.unrecognized];

  if (ops.sisters > 0) {
    const res = addInterviewSiblingsBatch(working, targetId, "female", ops.sisters);
    working = res.canvas;
    if (res.createdIds[0]) nextSelectedId = res.createdIds[0];
    summaryParts.push(`+${ops.sisters} ${ops.sisters === 1 ? "sister" : "sisters"}`);
  }
  if (ops.brothers > 0) {
    const res = addInterviewSiblingsBatch(working, targetId, "male", ops.brothers);
    working = res.canvas;
    if (res.createdIds[0]) nextSelectedId = res.createdIds[0];
    summaryParts.push(`+${ops.brothers} ${ops.brothers === 1 ? "brother" : "brothers"}`);
  }
  for (let i = 0; i < ops.daughters; i += 1) {
    const res = addInterviewChild(working, targetId, "female");
    working = res.canvas;
    if (res.createdId) nextSelectedId = res.createdId;
  }
  if (ops.daughters > 0) summaryParts.push(`+${ops.daughters} ${ops.daughters === 1 ? "daughter" : "daughters"}`);
  for (let i = 0; i < ops.sons; i += 1) {
    const res = addInterviewChild(working, targetId, "male");
    working = res.canvas;
    if (res.createdId) nextSelectedId = res.createdId;
  }
  if (ops.sons > 0) summaryParts.push(`+${ops.sons} ${ops.sons === 1 ? "son" : "sons"}`);

  if (ops.clearSibs) {
    const res = markUnaskedSiblingsUnaffected(working, targetId);
    working = res.canvas;
    if (res.updatedIds.length > 0) summaryParts.push(`${res.updatedIds.length} sibs unaffected`);
  }

  if (ops.status || ops.deceased || ops.age || ops.features.length > 0) {
    working = promoteNodeAndPathToProband(working, targetId);
    const existingChips = working.familyFeatureChips ?? [];
    const nextChips = [...existingChips];
    for (const f of ops.features) {
      const dup = nextChips.some(
        (c) => (f.hpoId && c.hpoId === f.hpoId) || c.text.toLowerCase() === f.text.toLowerCase(),
      );
      if (!dup) nextChips.push({ text: f.text, ...(f.hpoId ? { hpoId: f.hpoId } : {}) });
    }

    working = {
      ...working,
      ...(nextChips.length > existingChips.length ? { familyFeatureChips: nextChips } : {}),
      nodes: working.nodes.map((node) => {
        if (node.id !== targetId) return node;
        let updated = ops.status ? applyInterviewClinicalStatus(node, ops.status) : { ...node, isPlaceholder: false };
        if (ops.deceased) updated = { ...updated, deceased: true };
        if (ops.age) {
          updated = {
            ...updated,
            age: ops.age,
            interview: { ...updated.interview, ageUnknown: false },
          };
        }
        if (ops.features.length > 0) {
          const curFeatures = getNodeFeatures(updated);
          const merged: PedigreeFeature[] = [...curFeatures];
          for (const f of ops.features) {
            const exists = merged.some(
              (m) => (f.hpoId && m.hpoId === f.hpoId) || m.text.toLowerCase() === f.text.toLowerCase(),
            );
            if (!exists) {
              merged.push({
                id: nextInterviewId("feat"),
                text: f.text,
                ...(f.hpoId ? { hpoId: f.hpoId } : {}),
              });
            }
          }
          updated = {
            ...updated,
            features: merged,
            condition: syncConditionSummary(merged),
          };
        }
        return updated;
      }),
    };
    working = syncPlaceholderFlags(working);

    if (ops.status) summaryParts.push(ops.status);
    if (ops.deceased && !ops.age) summaryParts.push("deceased");
    if (ops.age) summaryParts.push(ops.age);
    if (ops.features.length > 0) summaryParts.push(ops.features.map((f) => `+${f.text}`).join(", "));
  }

  if (ops.consanguinityKind) {
    const scope = ops.consanguinityTarget ?? "self";
    const pair = findCoupleForShorthand(working, targetId, scope);
    if (pair) {
      const rel = tryApplyCoupleRelationship(working, pair[0], pair[1], ops.consanguinityKind);
      if (rel.ok) {
        working = rel.canvas;
        const roles = deriveRoleLabelMap(working);
        const nodeA = working.nodes.find((n) => n.id === pair[0]);
        const nodeB = working.nodes.find((n) => n.id === pair[1]);
        const nameA = nodeA?.label?.trim() || roles.get(pair[0]) || "Partner A";
        const nameB = nodeB?.label?.trim() || roles.get(pair[1]) || "Partner B";
        summaryParts.push(`${nameA} × ${nameB}: ${ops.consanguinityKind.replace(/_/g, " ")}`);
      }
    } else {
      unrecognized.push(scope === "parents" ? "parents (need 2 parents)" : "consanguinity (need partner)");
    }
  }

  const prevNodeIds = new Set(canvas.nodes.map((n) => n.id));
  const prevEdgeIds = new Set(canvas.edges.map((e) => e.id));
  const ghostNodes = working.nodes.filter((n) => !prevNodeIds.has(n.id));
  const ghostEdges = working.edges.filter((e) => !prevEdgeIds.has(e.id));

  return {
    hasCommands: summaryParts.length > 0,
    summary: summaryParts.join(" · "),
    unrecognized,
    nextCanvas: working,
    selectedId: nextSelectedId,
    ghostNodes,
    ghostEdges,
  };
}

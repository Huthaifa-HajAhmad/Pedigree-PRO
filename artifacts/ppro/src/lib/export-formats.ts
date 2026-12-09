import type { ExportCanvas, ExportInfo } from "./export-pedigree";

type ExportNode = ExportCanvas["nodes"][number];
type ParentIds = { fatherId: string | null; motherId: string | null };

const HAPLOPAINTER_HEADER = "FAMILY\tPERSON\tFATHER\tMOTHER\tGENDER\tAFFECTION\tIS_DECEASED\tIS_SAB_OR_TOP\tIS_PROBAND\tIS_ADOPTED\tARE_TWINS\tARE_CONSANGUINEOUS\tTEXT_INSIDE\tTEXT_BESIDE\tTEXT1_BELOW\tTEXT2_BELOW\tTEXT3_BELOW\tTEXT4_BELOW\tTEXT5_BELOW";
const HAPLOPAINTER_COLUMNS = 19;

function safeFilenameLocal(title: string): string {
  return title.replace(/[^a-z0-9\-_. ]/gi, "_").replace(/\s+/g, "_").slice(0, 60);
}

function familyIdOf(title: string): string {
  return title.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 20) || "FAM001";
}

// Gives every person an id that is unique and has no spaces. PED is whitespace-delimited, and node labels
// are user text ("Pat. GF") that can contain spaces or repeat.
function uniqueIndividualIds(nodes: ExportNode[]): Map<string, string> {
  const usedIds = new Set<string>();
  const idFor = new Map<string, string>();
  nodes.forEach((node, idx) => {
    const raw = node.label?.trim() ? node.label.trim() : `IND${idx + 1}`;
    const base = raw.replace(/[\s\t\n\r]+/g, "_").replace(/[^A-Za-z0-9_.-]/g, "_") || `IND${idx + 1}`;
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) candidate = `${base}_${suffix++}`;
    usedIds.add(candidate);
    idFor.set(node.id, candidate);
  });
  return idFor;
}

// Adds a parent to a child's record. A parent of known sex fills that slot. Otherwise the first empty slot is used.
function addParent(parents: ParentIds, parentNode: ExportNode | undefined, parentId: string): void {
  if (parentNode?.type === "male") parents.fatherId = parentId;
  else if (parentNode?.type === "female") parents.motherId = parentId;
  else if (!parents.fatherId) parents.fatherId = parentId;
  else if (!parents.motherId) parents.motherId = parentId;
}

// Each child's father and mother, read from the parent-child edges.
function parentsByChild(canvas: ExportCanvas): Map<string, ParentIds> {
  const nodeParentMap = new Map<string, ParentIds>();
  for (const edge of canvas.edges) {
    if (edge.type !== "parent-child") continue;
    const existing = nodeParentMap.get(edge.targetId) ?? { fatherId: null, motherId: null };
    addParent(existing, canvas.nodes.find(n => n.id === edge.sourceId), edge.sourceId);
    nodeParentMap.set(edge.targetId, existing);
  }
  return nodeParentMap;
}

// "1" for male, "2" for female, "0" for anything else. Used by both formats.
function sexCodeOf(node: ExportNode): string {
  return node.type === "male" ? "1" : node.type === "female" ? "2" : "0";
}

// One PED row: family id, person id, father id, mother id, sex code and phenotype code.
function pedRow(node: ExportNode, familyId: string, idFor: Map<string, string>, parents: ParentIds | undefined): string {
  const individualId = idFor.get(node.id) ?? node.id.replace(/\s+/g, "_");
  const phenoCode = node.affected ? "2" : "1";
  const fatherLabel = parents?.fatherId ? (idFor.get(parents.fatherId) ?? parents.fatherId) : "0";
  const motherLabel = parents?.motherId ? (idFor.get(parents.motherId) ?? parents.motherId) : "0";
  return [familyId, individualId, fatherLabel, motherLabel, sexCodeOf(node), phenoCode].join("\t");
}

export function exportPED(info: ExportInfo, canvas: ExportCanvas): string {
  const familyId = familyIdOf(info.title);
  const idFor = uniqueIndividualIds(canvas.nodes);
  const parentsOf = parentsByChild(canvas);

  const header = [`# Exported from Pedigree PRO - ${new Date().toISOString()}`, `# Title: ${info.title}`];
  const rows = canvas.nodes.map((node) => pedRow(node, familyId, idFor, parentsOf.get(node.id)));
  return [...header, ...rows].join("\n");
}

// "m_<group>" or "d_<group>" for a twin, from the twin edge that points at this person. "0" when not a twin.
function twinCode(canvas: ExportCanvas, node: ExportNode): string {
  const twinEdge = canvas.edges.find(e => e.targetId === node.id && "twinGroup" in e && e.twinGroup);
  if (!twinEdge || !("twinGroup" in twinEdge) || !twinEdge.twinGroup) return "0";
  const fields = twinEdge as Record<string, unknown>;
  return `${fields.twinType === "m" ? "m" : "d"}_${fields.twinGroup}`;
}

// "yes" when a consanguineous union touches this person, otherwise "0".
function consanguinityCode(canvas: ExportCanvas, node: ExportNode): string {
  const inUnion = canvas.edges.some(e => e.type === "consanguinity" && (e.sourceId === node.id || e.targetId === node.id));
  return inUnion ? "yes" : "0";
}

// The text lines written under a symbol: the age, then the condition. At most five columns are written.
function belowTexts(node: ExportNode): string[] {
  const texts: string[] = [];
  if (node.age) texts.push(`Age: ${node.age}`);
  if (node.condition) texts.push(node.condition);
  return texts;
}

// The coded columns: sex, affection level, then the deceased, sab, proband and adopted flags.
function haploPainterCodes(node: ExportNode): string[] {
  const affection = node.affected ? String(node.affectedLevel ?? 2) : "0";
  return [
    sexCodeOf(node),
    affection,
    node.deceased ? "1" : "0",
    node.type === "sab" ? "1" : "0",
    node.proband ? "1" : "0",
    node.adopted ? "1" : "0",
  ];
}

// The label of a parent, or "0" when the parent is unknown.
function parentLabelOf(canvas: ExportCanvas, parentId: string | null | undefined): string {
  return parentId ? (canvas.nodes.find(n => n.id === parentId)?.label ?? parentId) : "0";
}

function haploPainterRow(canvas: ExportCanvas, node: ExportNode, idx: number, familyId: string, parentsOf: Map<string, ParentIds>): string {
  const parents = parentsOf.get(node.id);
  const texts = belowTexts(node);
  const cols = [
    familyId,
    node.label || `IND${idx + 1}`,
    parentLabelOf(canvas, parents?.fatherId),
    parentLabelOf(canvas, parents?.motherId),
    ...haploPainterCodes(node),
    twinCode(canvas, node),
    consanguinityCode(canvas, node),
    "",
    node.label || "",
    ...texts,
    ...Array(Math.max(0, 5 - texts.length)).fill(""),
  ];
  return cols.slice(0, HAPLOPAINTER_COLUMNS).join("\t");
}

export function exportHaploPainterCSV(info: ExportInfo, canvas: ExportCanvas): string {
  const familyId = familyIdOf(info.title);
  const parentsOf = parentsByChild(canvas);
  const rows = canvas.nodes.map((node) => haploPainterRow(canvas, node, canvas.nodes.indexOf(node), familyId, parentsOf));
  return [HAPLOPAINTER_HEADER, ...rows].join("\n");
}

export function downloadPED(info: ExportInfo, canvas: ExportCanvas): void {
  const content = exportPED(info, canvas);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${safeFilenameLocal(info.title)}.ped`;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 5000);
}

export function downloadHaploPainterCSV(info: ExportInfo, canvas: ExportCanvas): void {
  const content = exportHaploPainterCSV(info, canvas);
  const blob = new Blob(["﻿" + content], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${safeFilenameLocal(info.title)}.hp`;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 5000);
}

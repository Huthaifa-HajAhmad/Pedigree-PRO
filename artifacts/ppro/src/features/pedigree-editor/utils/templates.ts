import type { CanvasData } from "../canvas/types";
import { createTemplateScope, type TemplateScope } from "./template-builders/scope";
import {
  buildAffectedSiblingsFamily,
  buildConsanguineousFamily,
  buildCousinMarriageFamily,
  buildNuclearFamily,
  buildThreeGenerationFamily,
  buildTwinsStarter,
} from "./template-builders/family-structure-templates";
import {
  buildAutosomalDominant,
  buildAutosomalRecessive,
  buildDeNovoMutation,
  buildGermlineMosaicism,
  buildIncompletePenetrance,
  buildMaternalImprinting,
  buildPaternalImprinting,
  buildPseudodominance,
} from "./template-builders/autosomal-templates";
import {
  buildMitochondrial,
  buildXLinkedDominant,
  buildXLinkedRecessive,
  buildYLinked,
} from "./template-builders/sex-linked-templates";

export interface TemplateOption {
  key: string;
  name: string;
  desc: string;
  category: "basic" | "consanguinity" | "inheritance" | "special";
}

const PEDIGREE_TEMPLATES: readonly TemplateOption[] = [
  { key: "nuclear",           name: "Nuclear Family",      desc: "2 parents + proband child", category: "basic" },
  { key: "three-gen",         name: "Three-Generation",    desc: "4 grandparents, 2 parents, proband", category: "basic" },
  { key: "affected-siblings", name: "Affected Siblings",   desc: "Parents + proband + 2 siblings", category: "basic" },
  { key: "consanguineous",    name: "Consanguineous",      desc: "Related parents + proband child", category: "consanguinity" },
  { key: "cousin-marriage",   name: "First-Cousin Marriage", desc: "3-generation tree showing cousin union", category: "consanguinity" },
  { key: "dominant-transmission", name: "Autosomal Dominant", desc: "3-generation dominant disease transmission", category: "inheritance" },
  { key: "recessive-transmission", name: "Autosomal Recessive", desc: "3-generation recessive disease transmission", category: "inheritance" },
  { key: "x-linked-carrier",  name: "X-Linked Recessive",  desc: "Carrier females and affected males transmission", category: "inheritance" },
  { key: "x-linked-dominant", name: "X-Linked Dominant",   desc: "3-generation X-linked dominant transmission", category: "inheritance" },
  { key: "mitochondrial-transmission", name: "Mitochondrial", desc: "3-generation maternal mitochondrial transmission", category: "inheritance" },
  { key: "y-linked-transmission", name: "Y-Linked",          desc: "3-generation Y-chromosomal transmission", category: "inheritance" },
  { key: "incomplete-penetrance", name: "AD Incomplete Penetrance", desc: "Autosomal dominant with incomplete penetrance", category: "inheritance" },
  { key: "imprinting-paternal", name: "Paternal Imprinting", desc: "Genomic imprinting with paternal allele silencing", category: "inheritance" },
  { key: "imprinting-maternal", name: "Maternal Imprinting", desc: "Genomic imprinting with maternal allele silencing", category: "inheritance" },
  { key: "pseudodominance",   name: "Pseudodominance",     desc: "Recessive trait appearing dominant in family", category: "inheritance" },
  { key: "germline-mosaicism", name: "Germline Mosaicism",  desc: "Unaffected parents with multiple affected children", category: "inheritance" },
  { key: "de-novo",           name: "De Novo Mutation",    desc: "Affected proband with unaffected parents and ancestors", category: "inheritance" },
  { key: "twins-template",    name: "Twins Starter",       desc: "Parents with monozygotic & dizygotic twins", category: "special" },
];

export interface CustomTemplate {
  key: string;
  name: string;
  desc: string;
  category: "custom";
  canvasData: CanvasData;
}

let cachedCustomTemplates: CustomTemplate[] = [];
let templatesInitialized = false;

async function persistCustomTemplatesEncrypted(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const { encryptDraft } = await import("@workspace/browser-backend");
    const encrypted = await encryptDraft(JSON.stringify(cachedCustomTemplates));
    localStorage.setItem("pedigree-pro-custom-templates", encrypted);
  } catch (err) {
    console.error("Failed to encrypt custom templates", err);
  }
}

export async function initCustomTemplates(): Promise<void> {
  if (typeof window === "undefined" || templatesInitialized) return;
  templatesInitialized = true;
  try {
    const stored = localStorage.getItem("pedigree-pro-custom-templates");
    if (!stored) return;
    try {
      const { decryptDraft } = await import("@workspace/browser-backend");
      const decrypted = await decryptDraft(stored);
      cachedCustomTemplates = JSON.parse(decrypted);
    } catch {
      // Check for legacy plaintext migration
      const maybePlain = JSON.parse(stored);
      if (Array.isArray(maybePlain)) {
        cachedCustomTemplates = maybePlain;
        // Re-encrypt immediately
        await persistCustomTemplatesEncrypted();
      }
    }
  } catch {
    cachedCustomTemplates = [];
  }
}

// Auto-trigger init in browser environment
if (typeof window !== "undefined") {
  initCustomTemplates().catch(() => {});
}

export function getCustomTemplates(): CustomTemplate[] {
  return cachedCustomTemplates;
}

export function saveCustomTemplate(name: string, desc: string, canvasData: CanvasData): void {
  if (typeof window === "undefined") return;
  const newTpl: CustomTemplate = {
    key: `custom_${Date.now()}`,
    name,
    desc,
    category: "custom",
    canvasData: {
      nodes: canvasData.nodes.map(n => ({
        id: n.id,
        type: n.type,
        x: n.x,
        y: n.y,
        affected: n.affected,
        affectedLevel: n.affectedLevel,
        carrier: n.carrier,
        deceased: n.deceased,
        proband: n.proband,
        adopted: n.adopted,
        label: n.label,
        age: n.age,
        color: n.color,
        color2: n.color2,
        colorQ1: n.colorQ1,
        colorQ2: n.colorQ2,
        colorQ3: n.colorQ3,
        colorQ4: n.colorQ4,
        genotype: n.genotype,
        genotype2: n.genotype2,
        additionalGenotypes: n.additionalGenotypes,
        shading: n.shading,
        stillbirth: n.stillbirth,
        insideText: n.insideText,
      })),
      edges: canvasData.edges.map(e => ({ ...e })),
      annotations: canvasData.annotations ? canvasData.annotations.map(a => ({ ...a })) : []
    }
  };
  cachedCustomTemplates = [...cachedCustomTemplates, newTpl];
  persistCustomTemplatesEncrypted().catch(() => {});
}

export function deleteCustomTemplate(key: string): void {
  if (typeof window === "undefined") return;
  cachedCustomTemplates = cachedCustomTemplates.filter(t => t.key !== key);
  persistCustomTemplatesEncrypted().catch(() => {});
}

export function getTemplateOptions(): readonly TemplateOption[] {
  const customs = getCustomTemplates().map(t => ({
    key: t.key,
    name: t.name,
    desc: t.desc,
    category: t.category as any
  }));
  return [...PEDIGREE_TEMPLATES, ...customs];
}

type TemplateBuilder = (scope: TemplateScope) => CanvasData;

const TEMPLATE_BUILDERS = new Map<string, TemplateBuilder>([
  ["nuclear", buildNuclearFamily],
  ["three-gen", buildThreeGenerationFamily],
  ["affected-siblings", buildAffectedSiblingsFamily],
  ["consanguineous", buildConsanguineousFamily],
  ["cousin-marriage", buildCousinMarriageFamily],
  ["dominant-transmission", buildAutosomalDominant],
  ["recessive-transmission", buildAutosomalRecessive],
  ["x-linked-carrier", buildXLinkedRecessive],
  ["x-linked-dominant", buildXLinkedDominant],
  ["mitochondrial-transmission", buildMitochondrial],
  ["y-linked-transmission", buildYLinked],
  ["incomplete-penetrance", buildIncompletePenetrance],
  ["imprinting-paternal", buildPaternalImprinting],
  ["imprinting-maternal", buildMaternalImprinting],
  ["pseudodominance", buildPseudodominance],
  ["germline-mosaicism", buildGermlineMosaicism],
  ["de-novo", buildDeNovoMutation],
  ["twins-template", buildTwinsStarter],
]);

export function buildTemplate(key: string): CanvasData {
  if (key.startsWith("custom_")) {
    const customTemplates = getCustomTemplates();
    const match = customTemplates.find(t => t.key === key);
    if (match) {
      const ts = Date.now();
      const mapId = (oldId: string) => `t${ts}_${oldId}`;
      return {
        nodes: match.canvasData.nodes.map(n => ({
          ...n,
          id: mapId(n.id)
        })),
        edges: match.canvasData.edges.map(e => ({
          ...e,
          id: `te${ts}_${e.id}`,
          sourceId: mapId(e.sourceId),
          targetId: mapId(e.targetId)
        })),
        annotations: match.canvasData.annotations ? match.canvasData.annotations.map(a => ({
          ...a,
          id: `ta${ts}_${a.id}`,
          // Free-floating annotations have an empty nodeId. Mapping "" would turn
          // them into "t<ts>_" and break every `!ann.nodeId` check downstream.
          nodeId: a.nodeId ? mapId(a.nodeId) : ""
        })) : []
      };
    }
  }

  const builder = TEMPLATE_BUILDERS.get(key);
  if (!builder) return { nodes: [], edges: [], annotations: [] };
  return builder(createTemplateScope(Date.now()));
}

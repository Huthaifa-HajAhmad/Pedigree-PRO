import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeWizardConfig } from "./types";

/** The people and links built so far. The prefix keeps this tree's ids apart from the rest of the canvas. */
interface TreeBuilder {
  prefix: string;
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
}

function addNode(
  b: TreeBuilder,
  id: string,
  type: PedigreeNode["type"],
  label: string,
  affected = false,
  extra: Partial<PedigreeNode> = {}
): void {
  b.nodes.push({
    id: b.prefix + id,
    type,
    affected,
    carrier: false,
    deceased: false,
    proband: id === "proband",
    label,
    age: "",
    x: 0,
    y: 0,
    ...extra,
  });
}

function addEdge(b: TreeBuilder, type: PedigreeEdge["type"], sourceId: string, targetId: string): void {
  b.edges.push({
    id: `${b.prefix}e_${b.edges.length + 1}`,
    type,
    sourceId: b.prefix + sourceId,
    targetId: b.prefix + targetId,
  });
}

/** A group of children of the same two parents, numbered from 1. The first `affectedCount` are affected. */
interface ChildGroup {
  idStem: string;
  labelStem: string;
  type: PedigreeNode["type"];
  count: number;
  affectedCount: number;
}

function addChildGroup(b: TreeBuilder, parents: [string, string], group: ChildGroup): void {
  for (let i = 1; i <= group.count; i++) {
    const id = `${group.idStem}_${i}`;
    addNode(b, id, group.type, `${group.labelStem} ${i}`, i <= group.affectedCount);
    for (const parent of parents) addEdge(b, "parent-child", parent, id);
  }
}

// The proband, both parents, and the couple link between the parents.
function addProbandAndParents(b: TreeBuilder, config: PedigreeWizardConfig): void {
  addNode(b, "proband", config.probandSex, "Proband", config.probandAffected, { proband: true });
  addNode(b, "father", "male", "Father", config.affectedFather);
  addNode(b, "mother", "female", "Mother", config.affectedMother);
  addEdge(b, "couple", "father", "mother");
  addEdge(b, "parent-child", "father", "proband");
  addEdge(b, "parent-child", "mother", "proband");
}

function addSiblings(b: TreeBuilder, config: PedigreeWizardConfig): void {
  addChildGroup(b, ["father", "mother"], {
    idStem: "brother", labelStem: "Brother", type: "male",
    count: config.brothers, affectedCount: config.affectedBrothersCount,
  });
  addChildGroup(b, ["father", "mother"], {
    idStem: "sister", labelStem: "Sister", type: "female",
    count: config.sisters, affectedCount: config.affectedSistersCount,
  });
}

// The father's parents, with their children who are the proband's paternal uncles and aunts.
function addPaternalLineage(b: TreeBuilder, config: PedigreeWizardConfig): void {
  addNode(b, "pgf", "male", "Pat. Grandfather", config.affectedPaternalGF);
  addNode(b, "pgm", "female", "Pat. Grandmother", config.affectedPaternalGM);
  addEdge(b, "couple", "pgf", "pgm");
  addEdge(b, "parent-child", "pgf", "father");
  addEdge(b, "parent-child", "pgm", "father");
  addChildGroup(b, ["pgf", "pgm"], {
    idStem: "pat_uncle", labelStem: "Pat. Uncle", type: "male",
    count: config.paternalUncles, affectedCount: config.affectedPaternalUnclesCount,
  });
  addChildGroup(b, ["pgf", "pgm"], {
    idStem: "pat_aunt", labelStem: "Pat. Aunt", type: "female",
    count: config.paternalAunts, affectedCount: config.affectedPaternalAuntsCount,
  });
}

// The mother's parents, with their children who are the proband's maternal uncles and aunts.
function addMaternalLineage(b: TreeBuilder, config: PedigreeWizardConfig): void {
  addNode(b, "mgf", "male", "Mat. Grandfather", config.affectedMaternalGF);
  addNode(b, "mgm", "female", "Mat. Grandmother", config.affectedMaternalGM);
  addEdge(b, "couple", "mgf", "mgm");
  addEdge(b, "parent-child", "mgf", "mother");
  addEdge(b, "parent-child", "mgm", "mother");
  addChildGroup(b, ["mgf", "mgm"], {
    idStem: "mat_uncle", labelStem: "Mat. Uncle", type: "male",
    count: config.maternalUncles, affectedCount: config.affectedMaternalUnclesCount,
  });
  addChildGroup(b, ["mgf", "mgm"], {
    idStem: "mat_aunt", labelStem: "Mat. Aunt", type: "female",
    count: config.maternalAunts, affectedCount: config.affectedMaternalAuntsCount,
  });
}

// The proband's spouse and their sons and daughters.
function addOffspring(b: TreeBuilder, config: PedigreeWizardConfig): void {
  addNode(b, "partner", config.partnerSex, "Spouse");
  addEdge(b, "couple", "proband", "partner");
  addChildGroup(b, ["proband", "partner"], {
    idStem: "son", labelStem: "Son", type: "male",
    count: config.sons, affectedCount: config.affectedSonsCount,
  });
  addChildGroup(b, ["proband", "partner"], {
    idStem: "daughter", labelStem: "Daughter", type: "female",
    count: config.daughters, affectedCount: config.affectedDaughtersCount,
  });
}

export function generateWizardPedigree(
  config: PedigreeWizardConfig,
  prefix: string
): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const builder: TreeBuilder = { prefix, nodes: [], edges: [] };
  addProbandAndParents(builder, config);
  addSiblings(builder, config);
  // Grandparent lineages are only drawn for three-generation trees.
  if (config.generations === 3 && config.includePaternal) addPaternalLineage(builder, config);
  if (config.generations === 3 && config.includeMaternal) addMaternalLineage(builder, config);
  if (config.hasPartner) addOffspring(builder, config);
  return { nodes: builder.nodes, edges: builder.edges };
}

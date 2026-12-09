import type { CanvasData } from "../../canvas/types";
import type { TemplateScope } from "./scope";

export function buildNuclearFamily(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const fId = n("f"), mId = n("m"), cId = n("c");
  return {
    nodes: [node("f", "male", "Father", 650, 130), node("m", "female", "Mother", 740, 130), node("c", "unknown", "Proband", 695, 270, { proband: true })],
    edges: [{ id: e("1"), type: "couple", sourceId: fId, targetId: mId }, { id: e("2"), type: "parent-child", sourceId: fId, targetId: cId }, { id: e("3"), type: "parent-child", sourceId: mId, targetId: cId }],
    annotations: [],
  };
}

export function buildThreeGenerationFamily(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const pgf = n("pgf"), pgm = n("pgm"), mgf = n("mgf"), mgm = n("mgm"), f = n("f"), m = n("m"), c = n("c");
  return {
    nodes: [
      node("pgf", "male", "Pat. GF", 530, 130), node("pgm", "female", "Pat. GM", 620, 130),
      node("mgf", "male", "Mat. GF", 780, 130), node("mgm", "female", "Mat. GM", 870, 130),
      node("f", "male", "Father", 575, 270), node("m", "female", "Mother", 825, 270),
      node("c", "unknown", "Proband", 700, 410, { proband: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: pgf, targetId: pgm }, { id: e("2"), type: "couple", sourceId: mgf, targetId: mgm },
      { id: e("3"), type: "parent-child", sourceId: pgf, targetId: f }, { id: e("4"), type: "parent-child", sourceId: pgm, targetId: f },
      { id: e("5"), type: "parent-child", sourceId: mgf, targetId: m }, { id: e("6"), type: "parent-child", sourceId: mgm, targetId: m },
      { id: e("7"), type: "couple", sourceId: f, targetId: m },
      { id: e("8"), type: "parent-child", sourceId: f, targetId: c }, { id: e("9"), type: "parent-child", sourceId: m, targetId: c },
    ],
    annotations: [],
  };
}

export function buildAffectedSiblingsFamily(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const f = n("f"), m = n("m"), s1 = n("s1"), s2 = n("s2"), s3 = n("s3");
  return {
    nodes: [
      node("f", "male", "Father", 645, 130), node("m", "female", "Mother", 755, 130),
      node("s1", "male", "Brother", 555, 270), node("s2", "unknown", "Proband", 700, 270, { proband: true, affected: true }),
      node("s3", "female", "Sister", 845, 270, { affected: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: f, targetId: m },
      { id: e("2"), type: "parent-child", sourceId: f, targetId: s1 }, { id: e("3"), type: "parent-child", sourceId: m, targetId: s1 },
      { id: e("4"), type: "parent-child", sourceId: f, targetId: s2 }, { id: e("5"), type: "parent-child", sourceId: m, targetId: s2 },
      { id: e("6"), type: "parent-child", sourceId: f, targetId: s3 }, { id: e("7"), type: "parent-child", sourceId: m, targetId: s3 },
    ],
    annotations: [],
  };
}

export function buildConsanguineousFamily(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const f = n("f"), m = n("m"), c = n("c");
  return {
    nodes: [node("f", "male", "Father", 645, 130), node("m", "female", "Mother", 755, 130), node("c", "unknown", "Proband", 700, 270, { proband: true })],
    edges: [{ id: e("1"), type: "consanguinity", sourceId: f, targetId: m }, { id: e("2"), type: "parent-child", sourceId: f, targetId: c }, { id: e("3"), type: "parent-child", sourceId: m, targetId: c }],
    annotations: [],
  };
}

export function buildCousinMarriageFamily(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  // Genetically accurate first-cousin marriage tree with symmetric alignment and one set of shared grandparents
  const pgf = n("pgf"), pgm = n("pgm"),
        fsib = n("fsib"), sp1 = n("sp1"), msib = n("msib"), sp2 = n("sp2"),
        c1 = n("c1"), c2 = n("c2"), proband = n("proband");
  return {
    nodes: [
      // Generation 1: Shared Grandparents
      node("pgf", "male", "Pat. Grandfather", 550, 130),
      node("pgm", "female", "Pat. Grandmother", 650, 130),
      // Generation 2: Siblings & Spouses
      node("sp1", "female", "Spouse 1", 400, 270),
      node("fsib", "male", "Father's Sibling", 500, 270),
      node("msib", "female", "Mother's Sibling", 700, 270),
      node("sp2", "male", "Spouse 2", 800, 270),
      // Generation 3: First Cousins (couple)
      node("c1", "male", "First Cousin 1", 450, 410),
      node("c2", "female", "First Cousin 2", 750, 410),
      // Generation 4: Proband Child
      node("proband", "unknown", "Proband", 600, 550, { proband: true }),
    ],
    edges: [
      // Grandparents couple
      { id: e("1"), type: "couple", sourceId: pgf, targetId: pgm },
      // Grandparents children
      { id: e("2"), type: "parent-child", sourceId: pgf, targetId: fsib },
      { id: e("3"), type: "parent-child", sourceId: pgm, targetId: fsib },
      { id: e("4"), type: "parent-child", sourceId: pgf, targetId: msib },
      { id: e("5"), type: "parent-child", sourceId: pgm, targetId: msib },
      // Sibling couples
      { id: e("6"), type: "couple", sourceId: fsib, targetId: sp1 },
      { id: e("7"), type: "couple", sourceId: msib, targetId: sp2 },
      // Cousins (parents midpoints: 450 and 750)
      { id: e("8"), type: "parent-child", sourceId: fsib, targetId: c1 },
      { id: e("9"), type: "parent-child", sourceId: sp1, targetId: c1 },
      { id: e("10"), type: "parent-child", sourceId: msib, targetId: c2 },
      { id: e("11"), type: "parent-child", sourceId: sp2, targetId: c2 },
      // Cousin marriage (consanguinity)
      { id: e("12"), type: "consanguinity", sourceId: c1, targetId: c2 },
      // Proband child under cousins couple midpoint 600
      { id: e("13"), type: "parent-child", sourceId: c1, targetId: proband },
      { id: e("14"), type: "parent-child", sourceId: c2, targetId: proband },
    ],
    annotations: [],
  };
}

export function buildTwinsStarter(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const f = n("f"), m = n("m"), t1 = n("t1"), t2 = n("t2"), t3 = n("t3"), t4 = n("t4");
  return {
    nodes: [
      node("f", "male", "Father", 630, 130), node("m", "female", "Mother", 770, 130),
      node("t1", "male", "Twin 1 (MZ)", 500, 270), node("t2", "male", "Twin 2 (MZ)", 600, 270),
      node("t3", "female", "Twin 3 (DZ)", 800, 270), node("t4", "female", "Twin 4 (DZ)", 900, 270),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: f, targetId: m },
      // Monozygotic twins tg1
      { id: e("2"), type: "parent-child", sourceId: f, targetId: t1, twinGroup: "tg1", twinType: "m" },
      { id: e("3"), type: "parent-child", sourceId: m, targetId: t1, twinGroup: "tg1", twinType: "m" },
      { id: e("4"), type: "parent-child", sourceId: f, targetId: t2, twinGroup: "tg1", twinType: "m" },
      { id: e("5"), type: "parent-child", sourceId: m, targetId: t2, twinGroup: "tg1", twinType: "m" },
      // Dizygotic twins tg2
      { id: e("6"), type: "parent-child", sourceId: f, targetId: t3, twinGroup: "tg2", twinType: "d" },
      { id: e("7"), type: "parent-child", sourceId: m, targetId: t3, twinGroup: "tg2", twinType: "d" },
      { id: e("8"), type: "parent-child", sourceId: f, targetId: t4, twinGroup: "tg2", twinType: "d" },
      { id: e("9"), type: "parent-child", sourceId: m, targetId: t4, twinGroup: "tg2", twinType: "d" },
    ],
    annotations: [],
  };
}

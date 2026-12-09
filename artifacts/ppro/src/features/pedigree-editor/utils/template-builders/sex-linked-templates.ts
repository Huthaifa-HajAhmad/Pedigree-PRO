import type { CanvasData } from "../../canvas/types";
import type { TemplateScope } from "./scope";

export function buildXLinkedRecessive(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"),
        proband = n("proband"), sib = n("sib");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father", 450, 270),
      node("m", "female", "Mother (Carrier)", 550, 270, { carrier: true }),
      node("uncle", "male", "Uncle", 750, 270),
      node("proband", "male", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister (Carrier)", 600, 410, { carrier: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: m },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: m },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("6"), type: "couple", sourceId: f, targetId: m },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("9"), type: "parent-child", sourceId: f, targetId: sib },
      { id: e("10"), type: "parent-child", sourceId: m, targetId: sib },
    ],
    annotations: [],
  };
}

export function buildXLinkedDominant(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"),
        proband = n("proband"), sib = n("sib");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father", 450, 270),
      node("m", "female", "Mother (Affected)", 550, 270, { affected: true }),
      node("uncle", "male", "Uncle", 750, 270),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister (Affected)", 600, 410, { affected: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: m },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: m },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("6"), type: "couple", sourceId: f, targetId: m },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("9"), type: "parent-child", sourceId: f, targetId: sib },
      { id: e("10"), type: "parent-child", sourceId: m, targetId: sib },
    ],
    annotations: [],
  };
}

export function buildMitochondrial(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"), un_sp = n("unsp"),
        proband = n("proband"), sib = n("sib"), un_c = n("unc");
  return {
    nodes: [
      node("gf", "male", "GF", 600, 130),
      node("gm", "female", "GM (Affected)", 700, 130, { affected: true }),
      node("f", "male", "Father", 450, 270),
      node("m", "female", "Mother (Affected)", 550, 270, { affected: true }),
      node("uncle", "male", "Uncle (Affected)", 750, 270, { affected: true }),
      node("unsp", "female", "Uncle Spouse", 850, 270),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister (Affected)", 600, 410, { affected: true }),
      node("unc", "unknown", "Uncle Child", 800, 410),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: m },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: m },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("6"), type: "couple", sourceId: f, targetId: m },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("9"), type: "parent-child", sourceId: f, targetId: sib },
      { id: e("10"), type: "parent-child", sourceId: m, targetId: sib },
      { id: e("11"), type: "couple", sourceId: uncle, targetId: un_sp },
      { id: e("12"), type: "parent-child", sourceId: uncle, targetId: un_c },
      { id: e("13"), type: "parent-child", sourceId: un_sp, targetId: un_c },
    ],
    annotations: [],
  };
}

export function buildYLinked(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"), un_sp = n("unsp"),
        proband = n("proband"), sib = n("sib"), un_c = n("unc");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father (Affected)", 450, 270, { affected: true }),
      node("m", "female", "Mother", 550, 270),
      node("uncle", "male", "Uncle (Affected)", 750, 270, { affected: true }),
      node("unsp", "female", "Uncle Spouse", 850, 270),
      node("proband", "male", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister", 600, 410),
      node("unc", "male", "Uncle Son (Affected)", 800, 410, { affected: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: m },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: m },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("6"), type: "couple", sourceId: f, targetId: m },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("9"), type: "parent-child", sourceId: f, targetId: sib },
      { id: e("10"), type: "parent-child", sourceId: m, targetId: sib },
      { id: e("11"), type: "couple", sourceId: uncle, targetId: un_sp },
      { id: e("12"), type: "parent-child", sourceId: uncle, targetId: un_c },
      { id: e("13"), type: "parent-child", sourceId: un_sp, targetId: un_c },
    ],
    annotations: [],
  };
}

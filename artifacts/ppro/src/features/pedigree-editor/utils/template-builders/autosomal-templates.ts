import type { CanvasData } from "../../canvas/types";
import type { TemplateScope } from "./scope";

export function buildAutosomalDominant(scope: TemplateScope): CanvasData {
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
      node("sib", "female", "Sister", 600, 410),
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

export function buildAutosomalRecessive(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"),
        proband = n("proband"), sib = n("sib");
  return {
    nodes: [
      node("gf", "male", "GF", 600, 130),
      node("gm", "female", "GM", 700, 130),
      node("f", "male", "Father (Carrier)", 450, 270, { carrier: true }),
      node("m", "female", "Mother (Carrier)", 550, 270, { carrier: true }),
      node("uncle", "male", "Uncle", 750, 270),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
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

export function buildIncompletePenetrance(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"),
        proband = n("proband"), sib = n("sib");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father", 450, 270),
      node("m", "female", "Mother (Carrier)", 550, 270),
      node("uncle", "male", "Uncle (Affected)", 750, 270, { affected: true }),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister", 600, 410),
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

export function buildPaternalImprinting(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"), un_sp = n("unsp"),
        proband = n("proband"), un_c = n("unc");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father (Carrier)", 750, 270),
      node("m", "female", "Mother", 850, 270),
      node("uncle", "female", "Aunt (Carrier)", 550, 270),
      node("unsp", "male", "Aunt Spouse", 450, 270),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("unc", "unknown", "Cousin (Unaffected)", 800, 410),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: f },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: f },
      { id: e("6"), type: "couple", sourceId: un_sp, targetId: uncle },
      { id: e("7"), type: "parent-child", sourceId: un_sp, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: uncle, targetId: proband },
      { id: e("9"), type: "couple", sourceId: f, targetId: m },
      { id: e("10"), type: "parent-child", sourceId: f, targetId: un_c },
      { id: e("11"), type: "parent-child", sourceId: m, targetId: un_c },
    ],
    annotations: [],
  };
}

export function buildMaternalImprinting(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"), uncle = n("uncle"), un_sp = n("unsp"),
        proband = n("proband"), un_c = n("unc");
  return {
    nodes: [
      node("gf", "male", "GF (Affected)", 600, 130, { affected: true }),
      node("gm", "female", "Grandmother", 700, 130),
      node("f", "male", "Father (Affected)", 750, 270, { affected: true }),
      node("m", "female", "Mother", 850, 270),
      node("uncle", "female", "Aunt (Affected)", 550, 270, { affected: true }),
      node("unsp", "male", "Aunt Spouse", 450, 270),
      node("proband", "unknown", "Proband", 500, 410, { proband: true }),
      node("unc", "unknown", "Cousin (Affected)", 800, 410, { affected: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: uncle },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: uncle },
      { id: e("4"), type: "parent-child", sourceId: gf, targetId: f },
      { id: e("5"), type: "parent-child", sourceId: gm, targetId: f },
      { id: e("6"), type: "couple", sourceId: un_sp, targetId: uncle },
      { id: e("7"), type: "parent-child", sourceId: un_sp, targetId: proband },
      { id: e("8"), type: "parent-child", sourceId: uncle, targetId: proband },
      { id: e("9"), type: "couple", sourceId: f, targetId: m },
      { id: e("10"), type: "parent-child", sourceId: f, targetId: un_c },
      { id: e("11"), type: "parent-child", sourceId: m, targetId: un_c },
    ],
    annotations: [],
  };
}

export function buildPseudodominance(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"),
        proband = n("proband"), sib1 = n("sib1"), sib2 = n("sib2");
  return {
    nodes: [
      node("gf", "male", "GF (Carrier)", 600, 130, { carrier: true }),
      node("gm", "female", "GM (Carrier)", 700, 130, { carrier: true }),
      node("f", "male", "Father (Affected)", 550, 270, { affected: true }),
      node("m", "female", "Mother (Carrier)", 650, 270, { carrier: true }),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib1", "male", "Brother (Affected)", 600, 410, { affected: true }),
      node("sib2", "female", "Sister (Carrier)", 700, 410, { carrier: true }),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: f },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: f },
      { id: e("4"), type: "couple", sourceId: f, targetId: m },
      { id: e("5"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("6"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: sib1 },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: sib1 },
      { id: e("9"), type: "parent-child", sourceId: f, targetId: sib2 },
      { id: e("10"), type: "parent-child", sourceId: m, targetId: sib2 },
    ],
    annotations: [],
  };
}

export function buildGermlineMosaicism(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const f = n("f"), m = n("m"), b = n("b"), proband = n("proband"), s = n("s");
  return {
    nodes: [
      node("f", "male", "Father", 650, 130),
      node("m", "female", "Mother", 740, 130),
      node("b", "male", "Brother (Affected)", 595, 270, { affected: true }),
      node("proband", "unknown", "Proband (Affected)", 695, 270, { proband: true, affected: true }),
      node("s", "female", "Sister", 795, 270),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: f, targetId: m },
      { id: e("2"), type: "parent-child", sourceId: f, targetId: b },
      { id: e("3"), type: "parent-child", sourceId: m, targetId: b },
      { id: e("4"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("5"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("6"), type: "parent-child", sourceId: f, targetId: s },
      { id: e("7"), type: "parent-child", sourceId: m, targetId: s },
    ],
    annotations: [],
  };
}

export function buildDeNovoMutation(scope: TemplateScope): CanvasData {
  const { n, e, node } = scope;
  const gf = n("gf"), gm = n("gm"), f = n("f"), m = n("m"),
        proband = n("proband"), sib = n("sib");
  return {
    nodes: [
      node("gf", "male", "GF", 600, 130),
      node("gm", "female", "GM", 700, 130),
      node("f", "male", "Father", 500, 270),
      node("m", "female", "Mother", 600, 270),
      node("proband", "unknown", "Proband (Affected)", 500, 410, { proband: true, affected: true }),
      node("sib", "female", "Sister", 600, 410),
    ],
    edges: [
      { id: e("1"), type: "couple", sourceId: gf, targetId: gm },
      { id: e("2"), type: "parent-child", sourceId: gf, targetId: m },
      { id: e("3"), type: "parent-child", sourceId: gm, targetId: m },
      { id: e("4"), type: "couple", sourceId: f, targetId: m },
      { id: e("5"), type: "parent-child", sourceId: f, targetId: proband },
      { id: e("6"), type: "parent-child", sourceId: m, targetId: proband },
      { id: e("7"), type: "parent-child", sourceId: f, targetId: sib },
      { id: e("8"), type: "parent-child", sourceId: m, targetId: sib },
    ],
    annotations: [],
  };
}

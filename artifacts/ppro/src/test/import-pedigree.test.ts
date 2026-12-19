import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import { parseHaploPainterCSV, parseCsv, parseFile, deduplicateEdges } from "@/lib/import-pedigree";

describe("parseHaploPainterCSV", () => {
  it("parses a basic 3-generation tab-delimited pedigree", () => {
    const lines = [
      "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t2\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t3\t1\t2\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t4\t1\t2\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    expect(result.warnings).toHaveLength(0);
    expect(result.canvasData.nodes).toHaveLength(4);
    expect(result.canvasData.edges).toHaveLength(5); // 1 couple + 4 parent-child
    const coupleEdges = result.canvasData.edges.filter((e) => e.type === "couple");
    expect(coupleEdges).toHaveLength(1);
  });

  it("parses deceased, proband, and SAB flags", () => {
    const lines = ["FAM001\t1\t0\t0\t1\t1\t1\t1\t1\t0\t.\t.\t.\t.\t.\t.\t.\t.\t."];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    const node = result.canvasData.nodes[0];
    expect(node).toBeDefined();
    expect(node!.deceased).toBe(true);
    expect(node!.proband).toBe(true);
    expect(node!.notes).toContain("(SAB)");
  });

  it("parses twin groups and sets twinGroup on edges", () => {
    const lines = [
      "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t2\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t3\t1\t2\t1\t1\t0\t0\t0\t0\tm_A\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t4\t1\t2\t1\t1\t0\t0\t0\t0\tm_A\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t5\t1\t2\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    const twinEdges = result.canvasData.edges.filter((e) => e.twinGroup === "A");
    expect(twinEdges).toHaveLength(4); // 2 children × 2 parents
    expect(twinEdges[0]?.twinType).toBe("m");
  });

  it("parses consanguinity and creates consanguinity edge", () => {
    const lines = [
      "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\tC\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t2\t0\t0\t2\t1\t0\t0\t0\t0\t.\tC\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t3\t1\t2\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    const consangEdge = result.canvasData.edges.find((e) => e.type === "consanguinity");
    expect(consangEdge).toBeDefined();
  });

  it("collects text fields into notes", () => {
    const lines = ["FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\tA\tB\tC\tD\tE\t.\t."];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    expect(result.canvasData.nodes[0]?.notes).toContain("Inner: A");
    expect(result.canvasData.nodes[0]?.notes).toContain("Side: B");
    expect(result.canvasData.nodes[0]?.notes).toContain("C");
    expect(result.canvasData.nodes[0]?.notes).toContain("D");
    expect(result.canvasData.nodes[0]?.notes).toContain("E");
  });

  it("strips UTF-8 BOM", () => {
    const lines = ["FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t."];
    const bomContent = "\uFEFF" + lines.join("\n");
    const result = parseHaploPainterCSV(bomContent, "test.utf8");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);
  });

  it("caps warnings at 20 errors", () => {
    const lines = Array.from(
      { length: 25 },
      (_, i) => `FAM001\t${i + 1}\t0\t0\t9\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.`,
    );
    const result = parseHaploPainterCSV(lines.join("\n"), "test.utf8");
    expect(result.warnings.length).toBeGreaterThanOrEqual(20);
    expect(result.warnings.length).toBeLessThanOrEqual(25);
  });
});

describe("parseFile auto-detect for HaploPainter CSV", () => {
  it("routes tab-delimited with gender code to parseHaploPainterCSV", () => {
    const content = "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.";
    const result = parseFile(content, "family.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.suggestedTitle).toContain("FAM001");
  });

  it("routes headed .utf8 file to parseHaploPainterCSV via header peeking", () => {
    const lines = [
      "FAMILY\tPERSON\tFATHER\tMOTHER\tGENDER\tAFFECTION\tIS_DECEASED\tIS_PROBAND\t.\t.\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t2\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseFile(lines.join("\n"), "family.utf8");
    expect(result.canvasData.nodes).toHaveLength(2);
    expect(result.suggestedTitle).toContain("FAM001");
  });

  it("routes .utf8 extension to HaploPainter parser", () => {
    const content = "Individual: ID=1, Sex=Male, Father=0, Mother=0";
    const result = parseFile(content, "family.utf8");
    expect(result.canvasData.nodes).toHaveLength(1);
  });
});

describe("parseHaploPainterCSV robustness enhancements", () => {
  it("parses semicolon-delimited files correctly", () => {
    const lines = ["FAM001;1;0;0;1;1;0;0;0;0;.;.;.;.;.;.;.;.;."];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.canvasData.nodes[0]?.label).toBe("1");
  });

  it("parses comma-delimited files correctly", () => {
    const lines = ["FAM001,1,0,0,1,1,0,0,0,0,.,.,.,.,.,.,.,.,."];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.canvasData.nodes[0]?.label).toBe("1");
  });

  it("parses double-quoted fields correctly", () => {
    const lines = [
      '"FAM001"\t"1"\t"0"\t"0"\t"1"\t"1"\t"0"\t"0"\t"0"\t"0"\t"."\t"."\t"."\t"."\t"."\t"."\t"."\t"."\t"."',
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.canvasData.nodes[0]?.label).toBe("1");
  });

  it("detects and skips prefix-free header rows without generating warnings", () => {
    const lines = ["FAMILY\tPERSON\tFATHER\tMOTHER\tGENDER\tAFFECTION\tIS_DECEASED", "FAM001\t1\t0\t0\t1\t1\t0"];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);
  });

  it("parses full-word and case-insensitive gender and affection codes", () => {
    const lines = [
      "FAM001\t1\t0\t0\tMale\tAffected\t0",
      "FAM001\t2\t0\t0\tfemale\tunaffected\t0",
      "FAM001\t3\t0\t0\tunknown\t-9\t0",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(3);
    expect(result.canvasData.nodes[0]?.type).toBe("male");
    expect(result.canvasData.nodes[1]?.type).toBe("female");
    expect(result.canvasData.nodes[2]?.type).toBe("unknown");
  });

  it("parses word-based and case-insensitive boolean flags", () => {
    const lines = ["FAM001\t1\t0\t0\t1\t1\tdeceased\tSAB\tproband\tadopted\t.\t.\t.\t.\t.\t.\t.\t.\t."];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    const node = result.canvasData.nodes[0]!;
    expect(node.deceased).toBe(true);
    expect(node.proband).toBe(true);
    expect(node.adopted).toBe(true);
    expect(node.notes).toContain("(SAB)");
  });

  it("parses twin groups with dashes or no delimiters", () => {
    const lines = [
      "FAM001\t1\t0\t0\t1\t1\t0\t0\t0\t0\tm-A\t.\t.\t.\t.\t.\t.\t.\t.",
      "FAM001\t2\t0\t0\t1\t1\t0\t0\t0\t0\tmA\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(2);
  });

  it("warns when referenced parents are missing from the file", () => {
    const lines = ["FAM001\t1\tFATHER_1\tMOTHER_1\t1\t1\t0"];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.warnings).toContain(
      'Individual "1" references father "FATHER_1" but this father is not defined in the file.',
    );
    expect(result.warnings).toContain(
      'Individual "1" references mother "MOTHER_1" but this mother is not defined in the file.',
    );
  });

  it("aligns spouses and sibling groups horizontally on the same Y-row", () => {
    const lines = [
      "1\tI:1\t1\t2\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tI:2\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tI:3\t1\t2\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tI:4\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tII:1\tI:3\tI:4\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tII:2\tI:1\tI:2\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tII:3\tI:1\tI:2\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\tII:4\tI:3\tI:4\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\t1\t0\t0\t1\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
      "1\t2\t0\t0\t2\t1\t0\t0\t0\t0\t.\t.\t.\t.\t.\t.\t.\t.\t.",
    ];
    const result = parseHaploPainterCSV(lines.join("\n"), "test.csv");
    const nodeMap = new Map(result.canvasData.nodes.map((n) => [n.label, n]));

    const checkSpouses = (id1: string, id2: string) => {
      const n1 = nodeMap.get(id1);
      const n2 = nodeMap.get(id2);
      expect(n1).toBeDefined();
      expect(n2).toBeDefined();
      expect(n1!.y).toBe(n2!.y);
    };

    checkSpouses("1", "2");
    checkSpouses("I:1", "I:2");
    checkSpouses("I:3", "I:4");
    checkSpouses("II:1", "II:2");
    checkSpouses("II:3", "II:4");

    expect(nodeMap.get("II:1")!.y).toBe(nodeMap.get("II:2")!.y);
    expect(nodeMap.get("II:3")!.y).toBe(nodeMap.get("II:4")!.y);
    expect(nodeMap.get("II:1")!.y).toBe(nodeMap.get("II:3")!.y);
  });

  it("correctly parses and layouts hpcsv_family-1.utf8 (cousin marriages)", () => {
    const fixturePath = path.join(import.meta.dirname, "fixtures", "hpcsv_family-1.txt");
    const content = fs.readFileSync(fixturePath, "utf8");
    const result = parseFile(content, "hpcsv_family-1.txt");
    expect(result.warnings).toHaveLength(0);

    const nodeMap = new Map(result.canvasData.nodes.map((n) => [n.label, n]));

    // Spouses must share the same Y row
    const checkSpouses = (id1: string, id2: string) => {
      const n1 = nodeMap.get(id1);
      const n2 = nodeMap.get(id2);
      expect(n1).toBeDefined();
      expect(n2).toBeDefined();
      expect(n1!.y).toBe(n2!.y);
    };

    checkSpouses("1", "2");
    checkSpouses("I:1", "I:2");
    checkSpouses("I:3", "I:4");
    checkSpouses("II:1", "II:2");
    checkSpouses("II:3", "II:4");

    // Sibling groups for III:1-8 and III:9-12 must not overlap in X space
    const child1_8 = Array.from({ length: 8 }, (_, i) => nodeMap.get(`III:${i + 1}`)!);
    const child9_12 = Array.from({ length: 4 }, (_, i) => nodeMap.get(`III:${i + 9}`)!);

    const maxX_1_8 = Math.max(...child1_8.map((c) => c.x));
    const minX_9_12 = Math.min(...child9_12.map((c) => c.x));

    // There must be a gap between the two sibships to prevent sibling bar merging
    expect(minX_9_12).toBeGreaterThan(maxX_1_8);
  });

  it("warns and drops invalid cyclic parent-child relationships during import", () => {
    // 2-node cycle: A is parent of B, B is parent of A
    const content = ["FAM001\tA\tB\t0\t1\t1", "FAM001\tB\tA\t0\t2\t1"].join("\n");
    const result = parseFile(content, "cycle.txt");
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(
      result.warnings.some(
        (w) =>
          w.includes("Dropped invalid structure") ||
          w.includes("Dropped node") ||
          w.includes("Circular") ||
          w.includes("Validation issue") ||
          w.includes("cycle"),
      ),
    ).toBe(true);
    // Since cycle is dropped, layout succeeds, and the orphaned nodes are removed
    expect(result.canvasData.nodes).toHaveLength(0);
    expect(result.canvasData.edges.filter((e) => e.type === "parent-child")).toHaveLength(0);
  });

  it("warns and drops self-loop edges and associated isolated/invalid nodes during import", () => {
    // Node A is parent of itself (self-loop), Node B is completely isolated
    const content = ["FAM001\tA\tA\t0\t1\t1", "FAM001\tB\t0\t0\t2\t1"].join("\n");
    const result = parseFile(content, "self_loop_isolated.txt");
    expect(result.warnings.length).toBeGreaterThan(0);
    // Warning for self-loop: edge is dropped
    expect(
      result.warnings.some(
        (w) => w.includes("Dropped edge") || w.includes("Self-connection") || w.includes("Validation warning"),
      ),
    ).toBe(true);
    // Since B is isolated, it is kept, but A is dropped because its self-loop edge was dropped.
    // Result has 1 node and 0 edges.
    expect(result.canvasData.nodes).toHaveLength(1);
    expect(result.canvasData.edges).toHaveLength(0);
  });

  it("preserves an uncle-niece couple on PED import with an avuncular validation warning", () => {
    const ped = [
      "FAM001 GF 0 0 1 1",
      "FAM001 GM 0 0 2 1",
      "FAM001 UNCLE GF GM 1 1",
      "FAM001 MOTHER GF GM 2 1",
      "FAM001 FATHER 0 0 1 1",
      "FAM001 NIECE FATHER MOTHER 2 1",
      "FAM001 CHILD UNCLE NIECE 1 2",
    ].join("\n");

    const result = parseFile(ped, "avuncular.ped");
    expect(result.droppedSummary).toBeUndefined();
    expect(result.canvasData.nodes).toHaveLength(7);

    const uncle = result.canvasData.nodes.find((n) => n.label === "UNCLE");
    const niece = result.canvasData.nodes.find((n) => n.label === "NIECE");
    expect(uncle).toBeDefined();
    expect(niece).toBeDefined();

    const coupleEdge = result.canvasData.edges.find(
      (e) =>
        (e.type === "couple" || e.type === "consanguinity") &&
        ((e.sourceId === uncle!.id && e.targetId === niece!.id) ||
          (e.sourceId === niece!.id && e.targetId === uncle!.id)),
    );
    expect(coupleEdge).toBeDefined();
    expect(
      result.warnings.some((w) => w.includes("Validation warning:") && w.toLowerCase().includes("avuncular")),
    ).toBe(true);
  });

  it("preserves an uncle-niece couple on CSV import with an avuncular validation warning", () => {
    const csv = [
      "id,family_id,father_id,mother_id,sex,affected",
      "GF,FAM001,0,0,male,1",
      "GM,FAM001,0,0,female,1",
      "UNCLE,FAM001,GF,GM,male,1",
      "MOTHER,FAM001,GF,GM,female,1",
      "FATHER,FAM001,0,0,male,1",
      "NIECE,FAM001,FATHER,MOTHER,female,1",
      "CHILD,FAM001,UNCLE,NIECE,male,2",
    ].join("\n");

    const result = parseCsv(csv, "avuncular.csv");
    expect(result.droppedSummary).toBeUndefined();
    expect(result.canvasData.nodes).toHaveLength(7);

    const uncle = result.canvasData.nodes.find((n) => n.label === "UNCLE");
    const niece = result.canvasData.nodes.find((n) => n.label === "NIECE");
    expect(uncle).toBeDefined();
    expect(niece).toBeDefined();

    const coupleEdge = result.canvasData.edges.find(
      (e) =>
        (e.type === "couple" || e.type === "consanguinity") &&
        ((e.sourceId === uncle!.id && e.targetId === niece!.id) ||
          (e.sourceId === niece!.id && e.targetId === uncle!.id)),
    );
    expect(coupleEdge).toBeDefined();
    expect(
      result.warnings.some((w) => w.includes("Validation warning:") && w.toLowerCase().includes("avuncular")),
    ).toBe(true);
  });

  it("keeps one copy of relationships and warns on CSV with a repeated individual/parent-child row", () => {
    const csv = [
      "id,family_id,father_id,mother_id,sex,affected",
      "1,FAM001,0,0,male,1",
      "2,FAM001,0,0,female,1",
      "3,FAM001,1,2,male,2",
      "3,FAM001,1,2,male,2",
    ].join("\n");

    const result = parseCsv(csv, "duplicate.csv");
    expect(result.canvasData.nodes).toHaveLength(3);
    expect(result.canvasData.edges.filter((e) => e.type === "couple")).toHaveLength(1);
    expect(result.canvasData.edges.filter((e) => e.type === "parent-child")).toHaveLength(2);
    expect(result.warnings.some((w) => /duplicate/i.test(w))).toBe(true);
    expect(result.droppedSummary).toBeUndefined();
  });

  it("keeps one copy of relationships and warns on PED with a repeated individual/parent-child row", () => {
    const ped = ["FAM001 1 0 0 1 1", "FAM001 2 0 0 2 1", "FAM001 3 1 2 1 2", "FAM001 3 1 2 1 2"].join("\n");

    const result = parseFile(ped, "duplicate.ped");
    expect(result.canvasData.nodes).toHaveLength(3);
    expect(result.canvasData.edges.filter((e) => e.type === "couple")).toHaveLength(1);
    expect(result.canvasData.edges.filter((e) => e.type === "parent-child")).toHaveLength(2);
    expect(result.warnings.some((w) => /duplicate/i.test(w))).toBe(true);
    expect(result.droppedSummary).toBeUndefined();
  });

  it("preserves a same-sex couple on PED import with a validation warning", () => {
    const ped = ["FAM001 1 0 0 1 1", "FAM001 2 0 0 1 1", "FAM001 3 1 2 1 2"].join("\n");

    const result = parseFile(ped, "same-sex.ped");
    expect(result.droppedSummary).toBeUndefined();
    expect(result.canvasData.nodes).toHaveLength(3);

    const n1 = result.canvasData.nodes.find((n) => n.label === "1");
    const n2 = result.canvasData.nodes.find((n) => n.label === "2");
    expect(n1).toBeDefined();
    expect(n2).toBeDefined();

    const coupleEdge = result.canvasData.edges.find(
      (e) =>
        e.type === "couple" &&
        ((e.sourceId === n1!.id && e.targetId === n2!.id) || (e.sourceId === n2!.id && e.targetId === n1!.id)),
    );
    expect(coupleEdge).toBeDefined();
    expect(result.canvasData.edges.filter((e) => e.type === "parent-child")).toHaveLength(2);
    expect(
      result.warnings.some((w) => w.includes("Validation warning:") && w.toLowerCase().includes("same-sex couple")),
    ).toBe(true);
  });

  it("preserves a same-sex couple on CSV import with a validation warning", () => {
    const csv = [
      "id,family_id,father_id,mother_id,sex,affected",
      "1,FAM001,0,0,female,1",
      "2,FAM001,0,0,female,1",
      "3,FAM001,1,2,female,2",
    ].join("\n");

    const result = parseCsv(csv, "same-sex.csv");
    expect(result.droppedSummary).toBeUndefined();
    expect(result.canvasData.nodes).toHaveLength(3);

    const n1 = result.canvasData.nodes.find((n) => n.label === "1");
    const n2 = result.canvasData.nodes.find((n) => n.label === "2");
    expect(n1).toBeDefined();
    expect(n2).toBeDefined();

    const coupleEdge = result.canvasData.edges.find(
      (e) =>
        e.type === "couple" &&
        ((e.sourceId === n1!.id && e.targetId === n2!.id) || (e.sourceId === n2!.id && e.targetId === n1!.id)),
    );
    expect(coupleEdge).toBeDefined();
    expect(result.canvasData.edges.filter((e) => e.type === "parent-child")).toHaveLength(2);
    expect(
      result.warnings.some((w) => w.includes("Validation warning:") && w.toLowerCase().includes("same-sex couple")),
    ).toBe(true);
  });
});

describe("deduplicateEdges", () => {
  it("keeps the first edge for repeated couple and parent-child pairs and records a warning", () => {
    const warnings: string[] = [];
    const deduped = deduplicateEdges(
      [
        { id: "e1", type: "couple", sourceId: "n1", targetId: "n2" },
        { id: "e2", type: "couple", sourceId: "n2", targetId: "n1" },
        { id: "e3", type: "parent-child", sourceId: "n1", targetId: "n3" },
        { id: "e4", type: "parent-child", sourceId: "n1", targetId: "n3" },
        { id: "e5", type: "parent-child", sourceId: "n3", targetId: "n1" },
        { id: "e6", type: "divorced", sourceId: "n1", targetId: "n2" },
      ],
      warnings,
    );

    expect(deduped.map((e) => e.id)).toEqual(["e1", "e3", "e5", "e6"]);
    expect(warnings).toEqual(["Removed 2 duplicate relationship links (kept first occurrence)."]);
  });
});

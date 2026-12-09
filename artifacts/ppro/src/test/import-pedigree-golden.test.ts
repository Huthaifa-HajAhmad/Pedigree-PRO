import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { parseCsv } from "@/lib/import-parse-csv";
import { parseHaploPainterCSV } from "@/lib/import-parse-haplopainter-csv";
import { parsePed } from "@/lib/import-parse-ped";
import { parseFile } from "@/lib/import-pedigree";
import type { ImportLayoutOptions } from "@/lib/import-types";

// Golden test: every import parser's output (nodes, edges, positions, warnings,
// titles and family ids) for a set of inputs, including bad rows and fallbacks.
// The expected output lives in fixtures/import-pedigree-golden.json. Refactors
// must not change it.

interface GoldenCase {
  name: string;
  filename: string;
  content: string;
  layoutOptions?: ImportLayoutOptions;
}

const HAPLO_CSV_FIXTURE = readFileSync(resolve(__dirname, "fixtures/hpcsv_family-1.txt"), "utf8");

const CASES: GoldenCase[] = [
  {
    name: "PLINK ped with comments, bad rows and duplicates",
    filename: "family.ped",
    content: [
      "# comment line",
      "FAM1 I1 0 0 1 2",
      "FAM1 I2 0 0 2 1",
      "FAM1 C1 I1 I2 1 2",
      "FAM1 C2 I1 I2 2 0",
      "FAM1 C2 I1 I2 2 1",
      "FAM1 BAD 1 2",
      "FAM2 G1 C1 C2 2 -9",
      "FAM2 G2 . 0 1 1",
    ].join("\n"),
  },
  {
    name: "UTF-8 CSV with a header and mixed codes",
    filename: "family.csv",
    content: [
      "ID,Family,Father,Mother,Sex,Affected,Name,Age",
      "I1,F1,0,0,male,unaffected,Grandfather,70",
      "I2,F1,0,0,female,affected,Grandmother,68",
      "C1,F1,I1,I2,m,2,Son,40",
      "C2,F1,I1,I2,f,,Daughter,38",
      "C3,F1,NA,I2,x,yes,Orphan,10",
      ",F1,,,m,,,",
      'C4,"F, 1",I1,I2,f,3,"Quoted, name",5',
    ].join("\n"),
  },
  {
    name: "CSV with no pedigree columns",
    filename: "contacts.csv",
    content: "name,city\nAnna,Paris",
  },
  {
    name: "empty CSV",
    filename: "empty.csv",
    content: "",
  },
  {
    name: "native HaploPainter save file",
    filename: "project.hp",
    content: "pst0 binary data",
  },
  {
    name: "HTML page saved as a pedigree file",
    filename: "login.csv",
    content: "<!DOCTYPE html><html><body>Sign in</body></html>",
  },
  {
    name: "HaploPainter CSV with bad rows, twins, SAB and missing parents",
    filename: "family.utf8",
    content: [
      "*Family\tPerson\tFather\tMother\tGender\tAffection\tDeceased\tSAB\tProband\tAdopted\tTwin\tConsang\tInner\tSide",
      "F1\tP1\t0\t0\t1\t0\t0\t0\t0\t0\t0\t0\tab\tx",
      "F1\tP2\t0\t0\t2\t1\t0\t0\t0\t0\t0\t0\t.\t.",
      "F1\tP3\tP1\tP2\t2\t2\t1\t0\t1\t0\tm-T1\t0\t.\t.",
      "F1\tP4\tP1\tP2\tm\t3\t0\t1\t0\t1\td-T1\t.\t.\t.",
      "F1\tP5\tMISSING\tP2\tf\tx\t0\t0\t0\t0\t0\t.\t.\t.",
      "F1\tP5\tP1\tP2\tf\t0\t0\t0\t0\t0\t0\t.\t.\t.",
      "F1\tP6\tP1\tP2\tz\t0\t0\t0\t0\t0\t0\t.\t.\t.",
      "F1\tP7\tP1\tP2\t1\tzz\t0\t0\t0\t0\t0\t0\t.\t.",
      "F1\tP8\tP1\tP2\t1\t1\t0\t0\t0\t0\t0\t0\t.\t.\textra\tcells",
    ].join("\n"),
  },
  {
    name: "HaploPainter CSV fixture from the repository",
    filename: "hpcsv_family-1.txt",
    content: HAPLO_CSV_FIXTURE,
  },
  {
    name: "HaploPainter explicit Individual: records",
    filename: "family.txt",
    content: [
      "Individual: id=I1, name=Grandpa, sex=m, affected=0",
      "Individual: id=I2, name=Grandma, sex=f, affected=1",
      "Individual: id=C1, father=I1, mother=I2, sex=2, affected=2",
      "Individual: id=C1, sex=1",
      "Individual: id=, sex=1",
      "Individual: id=C2, father=0, mother=., sex=f, phenotype=0",
    ].join("\n"),
  },
  {
    name: "HaploPainter header table with text sex codes",
    filename: "family.txt",
    content: [
      "ID\tName\tSex\tFather\tMother\tAffected",
      "I1\tGrandpa\tmale\t0\t0\t0",
      "I2\tGrandma\tfemale\t0\t0\t1",
      "I3\tSon\tmale\tI1\tI2\t2",
      "I4\tDaughter\tfemale\tI1\tI2\tx",
      "I4\tDaughter\tfemale\tI1\tI2\tx",
    ].join("\n"),
  },
  {
    name: "family too large for the document bounds falls back to file positions",
    filename: "family.csv",
    content: [
      "id,sex,father,mother,affected",
      "a,1,0,0,2",
      "b,2,0,0,1",
      "c,1,a,b,2",
      "d,2,a,b,0",
    ].join("\n"),
    layoutOptions: { coupleSpacing: 90, documentBounds: { maxX: 40, maxY: 40 } },
  },
];

function runAll(c: GoldenCase) {
  const opts = c.layoutOptions;
  const parsed = parseFile(c.content, c.filename, opts);
  return {
    parseFile: parsed,
    parsePed: parsePed(c.content, c.filename, opts),
    parseCsv: parseCsv(c.content, c.filename, opts),
    parseHaploPainterCSV: parseHaploPainterCSV(c.content, c.filename, opts),
  };
}

describe("import parsers golden output", () => {
  it("pins every parser's output for each input", async () => {
    const outputs = Object.fromEntries(CASES.map((c) => [c.name, runAll(c)]));
    await expect(JSON.stringify(outputs, null, 2)).toMatchFileSnapshot("./fixtures/import-pedigree-golden.json");
  });

  it("covers the warning and fallback paths", () => {
    const warnings = CASES.flatMap((c) => parseFile(c.content, c.filename, c.layoutOptions).warnings).join("\n");
    expect(warnings).toContain("Could not arrange the imported pedigree");
    expect(warnings).toContain("Duplicate individual ID");
    expect(warnings).toContain("native HaploPainter save file");
    expect(warnings).toContain("references father");
  });
});

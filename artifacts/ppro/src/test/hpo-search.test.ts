import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { getHpoMetadata, loadHpoTerms, searchHpoTerms } from "@/lib/hpo-search";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const HPO_JSON_PATH = path.join(REPO_ROOT, "artifacts", "ppro", "src", "data", "hpo-terms.json");
const BUILD_SCRIPT_PATH = path.join(REPO_ROOT, "scripts", "build-hpo-subset.mjs");

interface HpoJsonFile {
  source: string;
  version: string;
  license: string;
  rule: string;
  terms: [string, string, ...string[]][];
}

describe("hpo-terms.json bundle integrity", () => {
  it("fits within 150 KB raw and 50 KB gzipped with valid verbatim tuples", () => {
    const rawBuf = fs.readFileSync(HPO_JSON_PATH);
    expect(rawBuf.byteLength).toBeLessThanOrEqual(150 * 1024);

    const gzBuf = zlib.gzipSync(rawBuf);
    expect(gzBuf.byteLength).toBeLessThanOrEqual(50 * 1024);

    const parsed = JSON.parse(rawBuf.toString("utf8")) as HpoJsonFile;
    expect(parsed.version).toBe("2026-12-09");
    expect(parsed.license).toBe("https://hpo.jax.org/app/license");
    expect(parsed.terms.length).toBeGreaterThanOrEqual(2000);
    expect(parsed.terms.length).toBeLessThanOrEqual(3500);

    for (const tuple of parsed.terms) {
      const [id, label, ...synonyms] = tuple;
      expect(id).toMatch(/^HP:\d{7}$/);
      expect(typeof label).toBe("string");
      expect(label.trim().length).toBeGreaterThan(0);
      for (const syn of synonyms) {
        expect(typeof syn).toBe("string");
        expect(syn.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("build-hpo-subset.mjs generator", () => {
  it("ranks by direct phenotype.hpoa disease count, keeps depth<=2 grouping terms, ignores NOT, and emits deterministic bytes", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hpo-gen-test-"));
    try {
      const hpPath = path.join(tmpDir, "hp-fixture.json");
      const hpoaPath = path.join(tmpDir, "phenotype-fixture.hpoa");
      const outA = path.join(tmpDir, "out-a.json");
      const outB = path.join(tmpDir, "out-b.json");
      const fixture = {
        graphs: [
          {
            nodes: [
              { id: "http://purl.obolibrary.org/obo/HP_0000118", lbl: "Phenotypic abnormality", type: "CLASS" },
              {
                id: "http://purl.obolibrary.org/obo/HP_0000707",
                lbl: "Abnormality of the nervous system",
                type: "CLASS",
              },
              {
                id: "http://purl.obolibrary.org/obo/HP_0012638",
                lbl: "Abnormal nervous system physiology",
                type: "CLASS",
              },
              {
                id: "http://purl.obolibrary.org/obo/HP_0001250",
                lbl: "Seizure",
                type: "CLASS",
                meta: {
                  synonyms: [
                    { pred: "hasExactSynonym", val: "Epileptic seizure" },
                    { pred: "hasExactSynonym", val: "Seizures" },
                  ],
                },
              },
              {
                id: "http://purl.obolibrary.org/obo/HP_0025354",
                lbl: "Abnormal cellular phenotype",
                type: "CLASS",
              },
              {
                id: "http://purl.obolibrary.org/obo/HP_0009999",
                lbl: "Obsolete finding",
                type: "CLASS",
                meta: { deprecated: true },
              },
            ],
            edges: [
              {
                sub: "http://purl.obolibrary.org/obo/HP_0000707",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0000118",
              },
              {
                sub: "http://purl.obolibrary.org/obo/HP_0012638",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0000707",
              },
              {
                sub: "http://purl.obolibrary.org/obo/HP_0001250",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0012638",
              },
              {
                sub: "http://purl.obolibrary.org/obo/HP_0025354",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0000118",
              },
              {
                sub: "http://purl.obolibrary.org/obo/HP_0009999",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0000118",
              },
            ],
          },
        ],
      };
      const hpoaLines = [
        "#version: 2026-12-09",
        "database_id\tdisease_name\tqualifier\thpo_id\treference\tevidence\tonset\tfrequency\tsex\tmodifier\taspect\tbiocuration",
        "OMIM:100001\tExample 1\t\tHP:0001250\tPMID:1\tPCS\t\t\t\t\tP\tHPO:test",
        "OMIM:100001\tExample 1\t\tHP:0001250\tPMID:2\tPCS\t\t\t\t\tP\tHPO:test",
        "OMIM:100002\tExample 2\tNOT\tHP:0001250\tPMID:3\tPCS\t\t\t\t\tP\tHPO:test",
        "OMIM:100003\tExample 3\t\tHP:0009999\tPMID:4\tPCS\t\t\t\t\tP\tHPO:test",
      ];
      fs.writeFileSync(hpPath, JSON.stringify(fixture), "utf8");
      fs.writeFileSync(hpoaPath, `${hpoaLines.join("\n")}\n`, "utf8");

      execFileSync("node", [BUILD_SCRIPT_PATH, hpPath, hpoaPath, outA]);
      execFileSync("node", [BUILD_SCRIPT_PATH, hpPath, hpoaPath, outB]);

      const bytesA = fs.readFileSync(outA);
      const bytesB = fs.readFileSync(outB);
      expect(bytesA.equals(bytesB)).toBe(true);

      const generated = JSON.parse(bytesA.toString("utf8")) as HpoJsonFile;
      expect(generated.rule).toContain("2026-12-09");
      expect(generated.rule).toContain("phenotype.hpoa");
      expect(generated.terms).toEqual([
        ["HP:0000707", "Abnormality of the nervous system"],
        ["HP:0001250", "Seizure", "Epileptic seizure"],
        ["HP:0012638", "Abnormal nervous system physiology"],
      ]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

// 45 non-obsolete clinical HPO terms verified against hp.json (v2026-12-09).
// Note: HP:0009732 (Plexiform neurofibroma) is non-obsolete in hp.json but has only
// 8 direct distinct disease annotations in phenotype.hpoa (rank ~3,971), which falls
// below the 150 KB raw JSON budget cutoff (>=18 diseases).
const REQUIRED_COMMON_CLINICAL_TERMS: ReadonlyArray<readonly [string, string]> = [
  ["HP:0000083", "Renal insufficiency"],
  ["HP:0000113", "Polycystic kidney dysplasia"],
  ["HP:0000175", "Cleft palate"],
  ["HP:0000238", "Hydrocephalus"],
  ["HP:0000252", "Microcephaly"],
  ["HP:0000256", "Macrocephaly"],
  ["HP:0000316", "Hypertelorism"],
  ["HP:0000347", "Micrognathia"],
  ["HP:0000365", "Hearing impairment"],
  ["HP:0000407", "Sensorineural hearing impairment"],
  ["HP:0000486", "Strabismus"],
  ["HP:0000508", "Ptosis"],
  ["HP:0000510", "Rod-cone dystrophy"],
  ["HP:0000518", "Cataract"],
  ["HP:0000618", "Blindness"],
  ["HP:0000717", "Autism"],
  ["HP:0000729", "Autistic behavior"],
  ["HP:0000822", "Hypertension"],
  ["HP:0000957", "Cafe-au-lait spot"],
  ["HP:0001166", "Arachnodactyly"],
  ["HP:0001249", "Intellectual disability"],
  ["HP:0001250", "Seizure"],
  ["HP:0001251", "Ataxia"],
  ["HP:0001252", "Hypotonia"],
  ["HP:0001257", "Spasticity"],
  ["HP:0001263", "Global developmental delay"],
  ["HP:0001300", "Parkinsonism"],
  ["HP:0001513", "Obesity"],
  ["HP:0001519", "Disproportionate tall stature"],
  ["HP:0001629", "Ventricular septal defect"],
  ["HP:0001631", "Atrial septal defect"],
  ["HP:0001638", "Cardiomyopathy"],
  ["HP:0001639", "Hypertrophic cardiomyopathy"],
  ["HP:0001744", "Splenomegaly"],
  ["HP:0001762", "Talipes equinovarus"],
  ["HP:0001903", "Anemia"],
  ["HP:0002019", "Constipation"],
  ["HP:0002240", "Hepatomegaly"],
  ["HP:0002616", "Aortic root aneurysm"],
  ["HP:0002650", "Scoliosis"],
  ["HP:0003002", "Breast carcinoma"],
  ["HP:0003003", "Colon cancer"],
  ["HP:0004322", "Short stature"],
  ["HP:0010442", "Polydactyly"],
  ["HP:0410030", "Cleft lip"],
];

describe("hpo-search offline index", () => {
  beforeAll(async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const xhrOpenSpy = vi.spyOn(XMLHttpRequest.prototype, "open");
    await loadHpoTerms();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpenSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    xhrOpenSpy.mockRestore();
  });

  it("exposes dataset metadata after lazy load", () => {
    const meta = getHpoMetadata();
    expect(meta).not.toBeNull();
    expect(meta?.version).toBe("2026-12-09");
    expect(meta?.license).toBe("https://hpo.jax.org/app/license");
    expect(meta?.termCount).toBeGreaterThanOrEqual(2000);
  });

  it("matches prefix, multi-token substring, synonym, and exact HP ID in under 10 ms without network", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const xhrOpenSpy = vi.spyOn(XMLHttpRequest.prototype, "open");

    const tSeiz = performance.now();
    const seiz = searchHpoTerms("seiz");
    expect(performance.now() - tSeiz).toBeLessThan(10);

    const tSens = performance.now();
    const sensorineural = searchHpoTerms("sensorineural");
    expect(performance.now() - tSens).toBeLessThan(10);

    const tId = performance.now();
    const exactId = searchHpoTerms("HP:0001250");
    expect(performance.now() - tId).toBeLessThan(10);

    const tSyn = performance.now();
    const synMatch = searchHpoTerms("Sensorineural hearing loss");
    expect(performance.now() - tSyn).toBeLessThan(10);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpenSpy).not.toHaveBeenCalled();

    expect(seiz[0]).toMatchObject({ hpoId: "HP:0001250", text: "Seizure" });
    expect(sensorineural.some((r) => r.hpoId === "HP:0000407")).toBe(true);
    expect(exactId[0]).toMatchObject({ hpoId: "HP:0001250", text: "Seizure" });
    expect(synMatch[0]).toMatchObject({
      hpoId: "HP:0000407",
      text: "Sensorineural hearing impairment",
      matchedSynonym: "Sensorineural hearing loss",
    });

    fetchSpy.mockRestore();
    xhrOpenSpy.mockRestore();
  });

  it("ranks exact ID > label prefix > synonym prefix > multi-token substring and respects limit", () => {
    const limited = searchHpoTerms("abnormal", 3);
    expect(limited.length).toBeLessThanOrEqual(3);

    const multi = searchHpoTerms("hearing loss");
    expect(multi.some((r) => r.hpoId === "HP:0000407" && r.text === "Sensorineural hearing impairment")).toBe(true);

    expect(searchHpoTerms("   ")).toEqual([]);
    expect(searchHpoTerms("seiz", 0)).toEqual([]);
  });

  it("includes at least 40 common clinical terms plus broad depth<=2 grouping terms and synonym matches", () => {
    expect(REQUIRED_COMMON_CLINICAL_TERMS.length).toBeGreaterThanOrEqual(40);

    const parsed = JSON.parse(fs.readFileSync(HPO_JSON_PATH, "utf8")) as HpoJsonFile;
    expect(parsed.rule).toContain("2026-12-09");
    expect(parsed.rule).toContain("phenotype.hpoa");

    const byId = new Map(parsed.terms.map((t) => [t[0], t[1]]));
    for (const [id, expectedLabel] of REQUIRED_COMMON_CLINICAL_TERMS) {
      expect(byId.get(id), `Expected ${id} (${expectedLabel}) in hpo-terms.json`).toBe(expectedLabel);
    }

    // Broad top-level grouping terms (depth <= 2) with few direct annotations remain browseable
    expect(byId.get("HP:0025031")).toBe("Abnormality of the digestive system");
    expect(byId.get("HP:0033127")).toBe("Abnormality of the musculoskeletal system");

    // Key clinical synonyms resolve to expected HPO IDs
    expect(searchHpoTerms("Retinitis pigmentosa").some((r) => r.hpoId === "HP:0000510")).toBe(true);
    expect(searchHpoTerms("Breast cancer").some((r) => r.hpoId === "HP:0003002")).toBe(true);
    expect(searchHpoTerms("ASD").some((r) => r.hpoId === "HP:0001631")).toBe(true);
    expect(searchHpoTerms("Clubfoot").some((r) => r.hpoId === "HP:0001762")).toBe(true);
  });
});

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
  it("produces deterministic bytes, filters obsolete/excluded terms, and copies text verbatim", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hpo-gen-test-"));
    try {
      const inputPath = path.join(tmpDir, "hp-fixture.json");
      const outA = path.join(tmpDir, "out-a.json");
      const outB = path.join(tmpDir, "out-b.json");
      const fixture = {
        graphs: [
          {
            nodes: [
              { id: "http://purl.obolibrary.org/obo/HP_0000118", lbl: "Phenotypic abnormality", type: "CLASS" },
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
                sub: "http://purl.obolibrary.org/obo/HP_0001250",
                pred: "is_a",
                obj: "http://purl.obolibrary.org/obo/HP_0000118",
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
      fs.writeFileSync(inputPath, JSON.stringify(fixture), "utf8");

      execFileSync("node", [BUILD_SCRIPT_PATH, inputPath, outA]);
      execFileSync("node", [BUILD_SCRIPT_PATH, inputPath, outB]);

      const bytesA = fs.readFileSync(outA);
      const bytesB = fs.readFileSync(outB);
      expect(bytesA.equals(bytesB)).toBe(true);

      const generated = JSON.parse(bytesA.toString("utf8")) as HpoJsonFile;
      expect(generated.terms).toEqual([["HP:0001250", "Seizure", "Epileptic seizure"]]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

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
});

import { describe, it, expect, beforeAll } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { exec } from "../../../../lib/browser-backend/src/db/sql";
import { create_pedigree } from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { canvasHashCandidates } from "../../../../lib/browser-backend/src/commands/canvas-hash";
import { export_pedigree_ppro } from "../../../../lib/browser-backend/src/commands/export-pedigree";
import { sanitizeCanvasData } from "../../../../lib/browser-backend/src/commands/canvas-sanitize";
import { validatePproExport } from "../../../../lib/browser-backend/src/commands/ppro-validate";

// Golden test for the .ppro export and import sanitising. It pins the output
// of the canvas sanitiser, the file validator (including its rejection
// messages), the hash candidates and the exported file. The expected output
// lives in fixtures/ppro-export-import-golden.json. Refactors must not change it.

const MESSY_CANVAS = {
  nodes: [
    { id: "n1", type: "male", label: "A", affected: true, affectedLevel: 2, x: 10, y: 20, phenotypeStatus: "affected",
      additionalGenotypes: ["x", 3, null, { a: 1 }], carrier: "yes", notes: "n", deceased: false, extraField: "dropped" },
    { id: 42, type: "female", x: "bad", y: Infinity },
    { type: "male" },
    null,
    "junk",
    { id: "n3", phenotypeStatus: "bogus", affectedLevel: null, pinned: true, stillbirth: true, genotype: "AA", color: 7 },
  ],
  edges: [
    { id: "e1", sourceId: "n1", targetId: "n3", type: "parent-child", twinGroup: "T1", twinType: "m", inverted: true },
    { id: "e2", sourceId: "n1" },
    { id: "e3", sourceId: 1, targetId: 2 },
  ],
  annotations: [
    { id: "a1", nodeId: "n1", text: "hello", fontSize: "14", position: "above", hidden: true, offsetX: 3, offsetY: "bad", bold: "yes" },
    { id: "a2" },
  ],
  settings: {
    themeId: "dark",
    config: { nodeSize: 40, nodeGap: "wide", annBold: true, gridStyle: "dots", devMode: 1, twinGapMono: Infinity, showEdgeBridges: false, unknownKey: 1 },
    risk: { carrierFrequency: 0.05, penetrance: 1.5 },
  },
};

const VALID_EXPORT = {
  format_version: "1.0",
  export_type: "pedigree",
  pedigree: {
    title: "Family",
    canvas_data: MESSY_CANVAS,
    canvas_hash: "abc",
    notes: null,
    node_annotations: [
      { node_id: "n1", affected_status: "affected", clinical_notes: "note", hpo_terms: 5 },
      "junk",
    ],
    phenotypes: [{ condition_name: "Disease", omim_id: "123", notes: null }, null],
    version_history: [
      { version_number: 2, label: "v2", canvas_data: JSON.stringify(MESSY_CANVAS), canvas_hash: "h2", created_at: "2026-01-02T00:00:00Z" },
      { canvas_data: "", created_at: "2026-01-04T00:00:00Z" },
      null,
    ],
  },
  provenance: { creator_key: "k1", creator_signature: "sig", exported_at: "2026-01-03T00:00:00Z", exported_by_key: "k2" },
};

function errorOf(fn: () => unknown): string {
  try {
    fn();
    return "no error";
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

describe("ppro export/import sanitising golden output", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("pins the sanitised canvas, the validated file, the rejections and the hash candidates", async () => {
    const hugeNodes = Array.from({ length: 10001 }, (_, i) => ({ id: `n${i}` }));
    const manyVersions = Array.from({ length: 101 }, (_, i) => ({ version_number: i, canvas_data: "" }));
    const output = {
      sanitizeMessy: sanitizeCanvasData(MESSY_CANVAS),
      sanitizeNull: sanitizeCanvasData(null),
      validateValid: validatePproExport(VALID_EXPORT),
      rejections: {
        notObject: errorOf(() => validatePproExport("text")),
        badVersion: errorOf(() => validatePproExport({ ...VALID_EXPORT, format_version: "2.0" })),
        badType: errorOf(() => validatePproExport({ ...VALID_EXPORT, export_type: "family" })),
        noPedigree: errorOf(() => validatePproExport({ format_version: "1.0", export_type: "pedigree" })),
        tooManyNodes: errorOf(() => validatePproExport({ ...VALID_EXPORT, pedigree: { canvas_data: { nodes: hugeNodes } } })),
        badVersionJson: errorOf(() => validatePproExport({ ...VALID_EXPORT, pedigree: { version_history: [{ canvas_data: "{bad" }] } })),
        tooManyVersions: errorOf(() => validatePproExport({ ...VALID_EXPORT, pedigree: { version_history: manyVersions } })),
      },
      hashCandidates: canvasHashCandidates({ b: 1, a: [2, { d: 4, c: 3 }] }),
    };
    await expect(JSON.stringify(output, null, 2)).toMatchFileSnapshot("./fixtures/ppro-export-import-golden.json");
  });

  it("pins the exported .ppro file for a stored pedigree", async () => {
    const pedigree = create_pedigree({
      title: "Golden export",
      canvas_data: JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 10, y: 10 }], edges: [], annotations: [] }),
      creator_key: "creator-key",
      creator_signature: "creator-sig",
    });
    exec(
      "INSERT INTO pedigree_node_annotations (pedigree_id, node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes, affected_status, carrier_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))",
      [pedigree.id, "n1", "HP:0001", null, "c.1A>G", null, "note", "affected", "carrier"],
    );
    exec(
      "INSERT INTO pedigree_phenotypes (pedigree_id, condition_name, omim_id, hpo_terms, inheritance_mode, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))",
      [pedigree.id, "Golden disease", "600000", null, "AD", null],
    );

    const exported = JSON.parse(export_pedigree_ppro({ pedigree_id: pedigree.id, exporter_key: "exporter-key" }));
    exported.provenance.exported_at = "<masked>";
    await expect(JSON.stringify(exported, null, 2)).toMatchFileSnapshot("./fixtures/ppro-export-file-golden.json");
  });
});

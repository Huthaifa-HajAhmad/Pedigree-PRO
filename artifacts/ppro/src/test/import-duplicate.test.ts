import { describe, it, expect, beforeAll } from "vitest";
import {
  initDb,
  create_pedigree,
  export_pedigree_ppro,
  import_pedigree_native,
  delete_pedigree,
  list_pedigrees,
} from "@workspace/browser-backend";

/** Builds a .ppro export of a new pedigree whose canvas carries the given label. */
function exportOf(label: string): { id: number; text: string } {
  const canvas = JSON.stringify({
    nodes: [{ id: "dup-1", type: "male", label, x: 10, y: 10 }],
    edges: [],
    annotations: [],
  });
  const source = create_pedigree({ title: label, canvas_data: canvas, creator_key: "anonymous" });
  const text = export_pedigree_ppro({ pedigree_id: source.id, exporter_key: "anonymous" });
  return { id: source.id, text };
}

describe("importing a .ppro file that is already in the library (browser)", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("returns the existing pedigree and creates no second copy", async () => {
    const { id, text } = exportOf("already-here");
    const before = list_pedigrees().length;

    const result = await import_pedigree_native({ path: text, importer_key: "importer" });

    expect(result.id).toBe(id);
    expect(result.duplicate).toBe(true);
    expect(list_pedigrees().length).toBe(before);
  });

  it("reports a pedigree that is not in the library yet as not a duplicate", async () => {
    const source = exportOf("brand-new");
    // Remove the source so the file no longer matches anything in the library.
    delete_pedigree({ id: source.id });

    const result = await import_pedigree_native({ path: source.text, importer_key: "importer" });

    expect(result.id).not.toBe(source.id);
    expect(result.duplicate).toBe(false);
  });
});

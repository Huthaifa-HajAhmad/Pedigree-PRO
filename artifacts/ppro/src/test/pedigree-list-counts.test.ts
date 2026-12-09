import { describe, it, expect, beforeAll } from "vitest";
import {
  create_pedigree,
  list_pedigrees,
  update_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { save_version, list_versions, get_version } from "../../../../lib/browser-backend/src/commands/versionCommands";
import { initDb } from "../../../../lib/browser-backend/src/db/init";

function canvasWithNodes(tag: string, nodeCount: number): string {
  const nodes = Array.from({ length: nodeCount }, (_, i) => ({ id: `n${i}`, type: "female", x: i, y: 0, label: tag }));
  return JSON.stringify({ nodes, edges: [], annotations: [] });
}

function summaryFor(id: number) {
  const row = list_pedigrees().find((p) => p.id === id);
  if (!row) throw new Error(`pedigree ${id} missing from list`);
  return row;
}

/**
 * Desktop shows a pedigree's member count from its latest saved version, and
 * falls back to the current canvas only when no version exists. The browser
 * must match that, so both builds show the same number.
 */
describe("list_pedigrees counts match the desktop rule", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("counts the current canvas when the pedigree has no saved versions", () => {
    const canvas = canvasWithNodes("unsaved", 7);
    const pedigree = create_pedigree({ title: "unsaved", canvas_data: canvas, creator_key: "key-count-0" });

    const row = summaryFor(pedigree.id);

    expect(row.node_count).toBe((JSON.parse(canvas) as { nodes: unknown[] }).nodes.length);
    expect(row.version_count).toBe(0);
  });

  it("counts the latest saved version, not an unsaved edit", async () => {
    const first = canvasWithNodes("first", 2);
    const latest = canvasWithNodes("latest", 5);
    const pedigree = create_pedigree({ title: "versioned", canvas_data: first, creator_key: "key-count-1" });
    save_version({ pedigree_id: pedigree.id, input: { canvas_data: first, saver_key: "key-count-1" } });
    const latestSaved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: latest, saver_key: "key-count-1" } });
    await update_pedigree({ id: pedigree.id, input: { canvas_data: canvasWithNodes("unsaved-edit", 9) } });

    const row = summaryFor(pedigree.id);
    const latestNodes = (JSON.parse(get_version({ pedigree_id: pedigree.id, version_id: latestSaved.id }).canvas_data) as { nodes: unknown[] }).nodes.length;

    expect(row.node_count).toBe(latestNodes);
    expect(row.node_count).toBe(5);
    expect(row.version_count).toBe(2);
    expect(list_versions({ pedigree_id: pedigree.id })).toHaveLength(2);
  });

  it("reports the right counts for several pedigrees in one call", () => {
    const a = create_pedigree({ title: "multi-a", canvas_data: canvasWithNodes("a", 3), creator_key: "key-count-2" });
    const b = create_pedigree({ title: "multi-b", canvas_data: canvasWithNodes("b", 4), creator_key: "key-count-2" });
    save_version({ pedigree_id: b.id, input: { canvas_data: canvasWithNodes("b", 6), saver_key: "key-count-2" } });

    expect(summaryFor(a.id).node_count).toBe(3);
    expect(summaryFor(b.id).node_count).toBe(6);
    expect(summaryFor(b.id).version_count).toBe(1);
  });
});

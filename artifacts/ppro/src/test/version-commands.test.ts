import { describe, it, expect, beforeAll } from "vitest";
import {
  create_pedigree,
  get_pedigree,
  update_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import {
  list_versions,
  get_version,
  save_version,
  restore_version,
  delete_version,
} from "../../../../lib/browser-backend/src/commands/versionCommands";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import coupleEdgeTypes from "../../../../lib/browser-backend/src/couple-edge-types.json";
import {
  computeHash,
  generateEd25519Keypair,
  signData,
} from "../../../../lib/crypto/src/index";

/** A canvas with `nodeCount` people and one edge per type in `edgeTypes`. */
function canvasWith(tag: string, nodeCount: number, edgeTypes: string[] = []): string {
  const nodes = Array.from({ length: nodeCount }, (_, i) => ({
    id: `n${i}`, type: "male", x: 100 * i, y: 100, label: `${tag}-${i}`,
  }));
  const edges = edgeTypes.map((type, i) => ({
    id: `e${i}`, sourceId: "n0", targetId: "n1", type,
  }));
  return JSON.stringify({ nodes, edges, annotations: [] });
}

function countNodes(canvas: string): number {
  return (JSON.parse(canvas) as { nodes: unknown[] }).nodes.length;
}

describe("list_versions and get_version", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("lists metadata and counts without the full canvas", () => {
    const canvas = canvasWith("list", 4, ["couple"]);
    const pedigree = create_pedigree({ title: "list", canvas_data: canvas, creator_key: "key-list" });
    save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, label: "first", thumbnail: "thumb-1", saver_key: "key-list" } });
    save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, label: "second", thumbnail: "thumb-2", saver_key: "key-list" } });

    const rows = list_versions({ pedigree_id: pedigree.id });

    expect(rows.map((r) => r.version_number)).toEqual([2, 1]);
    for (const row of rows) {
      expect(row).not.toHaveProperty("canvas_data");
      expect(row.nodes_count).toBe(countNodes(canvas));
    }
    expect(rows[0]!.thumbnail).toBe("thumb-2");
    expect(rows[0]!.label).toBe("second");
  });

  it("returns the saved canvas for one version", () => {
    const canvas = canvasWith("get", 3);
    const pedigree = create_pedigree({ title: "get", canvas_data: canvas, creator_key: "key-get" });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, saver_key: "key-get" } });

    const fetched = get_version({ pedigree_id: pedigree.id, version_id: saved.id });

    expect(fetched.canvas_data).toBe(canvas);
    expect(fetched.id).toBe(saved.id);
  });

  it("refuses a version that belongs to a different pedigree", () => {
    const canvas = canvasWith("owner", 2);
    const owner = create_pedigree({ title: "owner", canvas_data: canvas, creator_key: "key-owner" });
    const other = create_pedigree({ title: "other", canvas_data: canvas, creator_key: "key-owner" });
    const saved = save_version({ pedigree_id: owner.id, input: { canvas_data: canvas, saver_key: "key-owner" } });

    expect(() => get_version({ pedigree_id: other.id, version_id: saved.id })).toThrow("Version not found");
  });
});

describe("delete_version", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("reports deleted: true only when a row was removed", () => {
    const canvas = canvasWith("delete", 2);
    const pedigree = create_pedigree({ title: "delete", canvas_data: canvas, creator_key: "key-del" });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, saver_key: "key-del" } });

    expect(delete_version({ pedigree_id: pedigree.id, version_id: saved.id })).toEqual({ deleted: true });
    expect(list_versions({ pedigree_id: pedigree.id })).toHaveLength(0);
    expect(delete_version({ pedigree_id: pedigree.id, version_id: saved.id })).toEqual({ deleted: false });
  });

  it("reports deleted: false and keeps the row when the pedigree does not match", () => {
    const canvas = canvasWith("delete-wrong", 2);
    const owner = create_pedigree({ title: "delete-owner", canvas_data: canvas, creator_key: "key-del2" });
    const other = create_pedigree({ title: "delete-other", canvas_data: canvas, creator_key: "key-del2" });
    const saved = save_version({ pedigree_id: owner.id, input: { canvas_data: canvas, saver_key: "key-del2" } });

    expect(delete_version({ pedigree_id: other.id, version_id: saved.id })).toEqual({ deleted: false });
    expect(list_versions({ pedigree_id: owner.id })).toHaveLength(1);
  });
});

describe("couple counts", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("uses the shared partnership edge list", () => {
    expect([...coupleEdgeTypes].sort()).toEqual(["consanguinity", "couple", "divorced", "separated"]);
  });

  it("counts every partnership edge type, but not parent-child edges", () => {
    const canvas = canvasWith("couples", 6, ["couple", "consanguinity", "divorced", "separated", "parent-child"]);
    const pedigree = create_pedigree({ title: "couples", canvas_data: canvas, creator_key: "key-couple" });

    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, saver_key: "key-couple" } });

    expect(saved.couple_count).toBe(4);
    expect(saved.nodes_count).toBe(6);
  });
});

describe("restore_version keeps the creator signature honest", () => {
  let creator: { publicKey: string; privateKey: string };

  beforeAll(async () => {
    await initDb();
    creator = await generateEd25519Keypair();
  });

  it("restores the canvas and returns the pedigree with it", async () => {
    const original = canvasWith("restore-body", 3);
    const pedigree = create_pedigree({ title: "restore-body", canvas_data: original, creator_key: "key-r0" });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: original, saver_key: "key-r0" } });
    await update_pedigree({ id: pedigree.id, input: { canvas_data: canvasWith("restore-body-edited", 5) } });

    const restored = await restore_version({ pedigree_id: pedigree.id, version_id: saved.id });

    expect(restored.canvas_data).toBe(original);
    expect(restored.canvas_hash).toBe(computeHash(original));
  });

  it("stores a fresh creator signature when it verifies for the restored canvas", async () => {
    const original = canvasWith("restore-fresh-original", 3);
    const pedigree = create_pedigree({
      title: "restore-fresh",
      canvas_data: canvasWith("restore-fresh-current", 5),
      creator_key: creator.publicKey,
    });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: original, saver_key: creator.publicKey } });
    const signature = await signData(computeHash(original), creator.privateKey);

    const restored = await restore_version({
      pedigree_id: pedigree.id,
      version_id: saved.id,
      creator_signature: signature,
    });

    expect(restored.creator_signature).toBe(signature);
  });

  it("drops a supplied signature that does not verify for the restored canvas", async () => {
    const original = canvasWith("restore-bad-original", 3);
    const pedigree = create_pedigree({
      title: "restore-bad",
      canvas_data: canvasWith("restore-bad-current", 5),
      creator_key: creator.publicKey,
    });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: original, saver_key: creator.publicKey } });
    const stranger = await generateEd25519Keypair();
    const wrongSignature = await signData(computeHash(original), stranger.privateKey);

    const restored = await restore_version({
      pedigree_id: pedigree.id,
      version_id: saved.id,
      creator_signature: wrongSignature,
    });

    expect(restored.creator_signature).toBeNull();
  });

  it("keeps the signature when the restored canvas is the one already signed", async () => {
    const canvas = canvasWith("restore-same", 3);
    const signature = await signData(computeHash(canvas), creator.privateKey);
    const pedigree = create_pedigree({ title: "restore-same", canvas_data: canvas, creator_key: creator.publicKey, creator_signature: signature });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, saver_key: creator.publicKey } });

    const restored = await restore_version({ pedigree_id: pedigree.id, version_id: saved.id });

    expect(restored.creator_signature).toBe(signature);
  });

  it("clears the old signature when restoring changes the canvas", async () => {
    const before = canvasWith("restore-change-a", 3);
    const pedigree = create_pedigree({
      title: "restore-change",
      canvas_data: before,
      creator_key: creator.publicKey,
      creator_signature: await signData(computeHash(before), creator.privateKey),
    });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: before, saver_key: creator.publicKey } });
    const edited = canvasWith("restore-change-b", 4);
    await update_pedigree({
      id: pedigree.id,
      input: { canvas_data: edited, creator_signature: await signData(computeHash(edited), creator.privateKey) },
    });
    expect(get_pedigree({ id: pedigree.id }).creator_signature).not.toBeNull();

    const restored = await restore_version({ pedigree_id: pedigree.id, version_id: saved.id });

    expect(restored.canvas_data).toBe(before);
    expect(restored.creator_signature).toBeNull();
  });
});

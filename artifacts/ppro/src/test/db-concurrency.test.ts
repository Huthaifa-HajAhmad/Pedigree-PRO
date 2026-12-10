import {
  create_pedigree,
  get_pedigree,
  initDb,
  list_patients,
  list_pedigrees,
  saveDb,
  update_pedigree,
  wipe_all_data,
} from "@workspace/browser-backend";
import { describe, it, expect, beforeEach } from "vitest";
import { withTransaction } from "../../../../lib/browser-backend/src/commands/types";
import { exec } from "../../../../lib/browser-backend/src/db";

describe("Browser Backend Concurrency & Transaction Integrity", () => {
  beforeEach(async () => {
    await wipe_all_data();
    await initDb();
  });

  it("coalesces concurrent initDb() calls into a single usable database", async () => {
    await wipe_all_data();
    await Promise.all([initDb(), initDb(), initDb(), initDb()]);

    const created = create_pedigree({
      title: "Coalesced Init Pedigree",
      creator_key: "key_coalesce",
    });
    expect(created.id).toBeGreaterThan(0);
    expect(get_pedigree({ id: created.id }).title).toBe("Coalesced Init Pedigree");
  });

  it("preserves every revision across rapid mutations interleaved with concurrent saveDb()", async () => {
    const initial = create_pedigree({
      title: "Revision 0",
      creator_key: "key_concurrency",
      canvas_data: JSON.stringify({ nodes: [], edges: [], annotations: [] }),
    });

    const savePromises: Promise<void>[] = [];
    for (let i = 1; i <= 20; i++) {
      update_pedigree({
        id: initial.id,
        input: {
          title: `Revision ${i}`,
          notes: `Iteration ${i}`,
        },
      });
      if (i % 4 === 0) {
        savePromises.push(saveDb());
      }
    }

    await Promise.all(savePromises);
    await saveDb();

    const fetched = get_pedigree({ id: initial.id });
    expect(fetched.title).toBe("Revision 20");
    expect(fetched.notes).toBe("Iteration 20");
    expect(list_pedigrees().length).toBeGreaterThanOrEqual(1);
  });

  it("rolls back all intermediate SQL mutations when withTransaction throws", () => {
    const beforeCount = list_patients().length;

    expect(() =>
      withTransaction(() => {
        exec(
          "INSERT INTO patients (first_name, last_name, created_at, updated_at) VALUES (?, ?, datetime('now'), datetime('now'))",
          ["Transient", "RollbackTest"],
        );
        throw new Error("Simulated mid-transaction failure");
      }),
    ).toThrow("Simulated mid-transaction failure");

    expect(list_patients().length).toBe(beforeCount);
  });

  it("clears stale creator_signature when canvas_data changes without a fresh signature, while title updates preserve it", () => {
    const signedCanvas = JSON.stringify({
      nodes: [
        {
          id: "n1",
          type: "male",
          label: "P",
          age: "",
          x: 0,
          y: 0,
          affected: true,
          carrier: false,
          deceased: false,
          proband: true,
        },
      ],
      edges: [],
      annotations: [],
    });
    const created = create_pedigree({
      title: "Signed Tree",
      canvas_data: signedCanvas,
      creator_key: "pub_key_1",
      creator_signature: "sig_initial",
    });
    expect(created.creator_signature).toBe("sig_initial");

    const renamedOnly = update_pedigree({
      id: created.id,
      input: { title: "Renamed Tree" },
    });
    expect(renamedOnly.title).toBe("Renamed Tree");
    expect(renamedOnly.creator_signature).toBe("sig_initial");

    const nextCanvas = JSON.stringify({
      nodes: [
        {
          id: "n1",
          type: "female",
          label: "P2",
          age: "",
          x: 10,
          y: 10,
          affected: true,
          carrier: false,
          deceased: false,
          proband: true,
        },
      ],
      edges: [],
      annotations: [],
    });
    const canvasEdited = update_pedigree({
      id: created.id,
      input: { canvas_data: nextCanvas },
    });
    expect(canvasEdited.canvas_data).toBe(nextCanvas);
    expect(canvasEdited.creator_signature).toBeNull();
  });
});

import { describe, it, expect, beforeAll } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import {
  create_pedigree,
  update_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import {
  create_patient,
  update_patient,
} from "../../../../lib/browser-backend/src/commands/patientCommands";

/**
 * Partial updates must keep every field the caller did not send. The tab rename
 * sends only `{ title }` and a patient edit may send only the changed fields.
 * The desktop build must behave the same way; these tests pin the browser side.
 */
describe("partial updates keep fields the caller did not send", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("renaming a pedigree keeps its canvas, notes and signature", async () => {
    const canvas = JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 1, y: 1 }], edges: [], annotations: [] });
    const created = create_pedigree({
      title: "Before rename",
      canvas_data: canvas,
      notes: "Keep me",
      creator_key: "creator-key",
      creator_signature: null,
    });

    const renamed = await update_pedigree({ id: created.id, input: { title: "After rename" } });

    expect(renamed.title).toBe("After rename");
    expect(renamed.canvas_data).toBe(canvas);
    expect(renamed.notes).toBe("Keep me");
    expect(renamed.creator_key).toBe("creator-key");
  });

  it("updating one patient field keeps the other fields", () => {
    const patient = create_patient({
      first_name: "Ada",
      last_name: "Lovelace",
      date_of_birth: "1815-12-10",
      sex: "female",
      referral_reason: "Family history",
    });

    const updated = update_patient({ id: patient.id, input: { last_name: "King" } });

    expect(updated.last_name).toBe("King");
    expect(updated.first_name).toBe("Ada");
    expect(updated.date_of_birth).toBe("1815-12-10");
    expect(updated.sex).toBe("female");
    expect(updated.referral_reason).toBe("Family history");
  });
});

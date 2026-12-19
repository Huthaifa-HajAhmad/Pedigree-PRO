import { describe, it, expect, beforeAll } from "vitest";
import {
  export_pedigree_ppro,
  import_pedigree_native,
  validatePproExport,
} from "../../../../lib/browser-backend/src/commands/importExportCommands";
import {
  create_pedigree,
  delete_pedigree,
  get_pedigree,
} from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { initDb } from "../../../../lib/browser-backend/src/db";
import { computeHash, generateEd25519Keypair, signData } from "../../../../lib/crypto/src/index";

/**
 * `.ppro` provenance contract.
 *
 * The export carries a `creator_signature` over `canvas_hash`, which is itself a
 * hash of the serialised canvas. Import previously recomputed the hash over a
 * re-sanitised canvas and verified the signature against *that*, so a genuine
 * export never verified and the recorded hash in the file was trusted blindly.
 */
describe(".ppro export/import signature contract", () => {
  const canvas = {
    nodes: [
      {
        id: "n1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label: "Proband",
        age: "34",
        x: 100,
        y: 100,
        color: "#334155",
        stillbirth: false,
      },
      {
        id: "n2",
        type: "female",
        affected: true,
        carrier: true,
        deceased: false,
        proband: false,
        label: "Sibling",
        age: "",
        x: 240,
        y: 100,
      },
    ],
    edges: [{ id: "e1", type: "couple", sourceId: "n1", targetId: "n2", twinGroup: "t1", twinType: "m" }],
    annotations: [{ id: "a1", nodeId: "n1", text: "Affected", color: "#000", fontSize: 12, position: "below" }],
    settings: {
      themeId: "clinical",
      config: { nodeGap: 72, twinGapMono: 18, gridStyle: "dots", showGenotypes: true },
    },
  };

  let keypair: { publicKey: string; privateKey: string };
  let canvasJson: string;
  let canvasHash: string;
  let signature: string;
  let pedigreeId: number;

  beforeAll(async () => {
    await initDb();
    keypair = await generateEd25519Keypair();
    canvasJson = JSON.stringify(canvas);
    canvasHash = computeHash(canvasJson);
    signature = await signData(canvasHash, keypair.privateKey);

    pedigreeId = create_pedigree({
      title: "Signature Contract",
      canvas_data: canvasJson,
      creator_key: keypair.publicKey,
      creator_signature: signature,
    }).id;
  });

  const exportFile = () =>
    JSON.parse(export_pedigree_ppro({ pedigree_id: pedigreeId, exporter_key: keypair.publicKey }));

  it("round-trips a genuine export without losing the creator signature", async () => {
    const file = exportFile();
    expect(file.pedigree.canvas_hash).toBe(canvasHash);
    expect(file.provenance.creator_signature).toBe(signature);

    const imported = await import_pedigree_native({ path: JSON.stringify(file) });

    expect(imported.canvas_hash).toBe(computeHash(imported.canvas_data!));
    expect(imported.creator_signature).toBe(signature);
  });

  it("keeps every persisted canvas field across the round trip", async () => {
    const file = exportFile();
    const imported = await import_pedigree_native({ path: JSON.stringify(file) });
    const restored = JSON.parse(imported.canvas_data!);

    expect(restored.nodes[0].color).toBe("#334155");
    expect(restored.nodes[1].affected).toBe(true);
    expect(restored.edges[0].twinGroup).toBe("t1");
    expect(restored.settings.config).toMatchObject({
      nodeGap: 72,
      twinGapMono: 18,
      gridStyle: "dots",
      showGenotypes: true,
    });
  });

  it("rejects a canvas swapped underneath its recorded hash", async () => {
    const file = exportFile();
    file.pedigree.canvas_data.nodes[0].label = "Tampered";
    // Keep the original hash and signature: they now describe a different canvas.
    await expect(import_pedigree_native({ path: JSON.stringify(file) })).rejects.toThrow(
      /does not match its recorded hash/,
    );
  });

  it("rejects a rewritten hash when the signature no longer matches", async () => {
    const file = exportFile();
    file.pedigree.canvas_data.nodes[0].label = "Tampered";
    file.pedigree.canvas_hash = computeHash(JSON.stringify(file.pedigree.canvas_data));

    await expect(import_pedigree_native({ path: JSON.stringify(file) })).rejects.toThrow(
      /signature verification failed/,
    );
  });

  it("imports an unsigned export and records a hash that matches the stored canvas", async () => {
    const file = exportFile();
    file.provenance.creator_signature = null;
    file.pedigree.canvas_hash = null;
    // Make the payload unique so the duplicate lookup does not return the original.
    file.pedigree.canvas_data.nodes[1].label = "Unsigned Import";

    const imported = await import_pedigree_native({ path: JSON.stringify(file) });
    expect(imported.canvas_hash).toBe(computeHash(imported.canvas_data!));
    expect(imported.creator_signature).toBeNull();
  });

  it("does not return a forged duplicate for a tampered canvas", async () => {
    const file = exportFile();
    file.pedigree.canvas_data.nodes[0].x = 9999;
    // A matching hash is supplied, so the tamper must be caught by the signature,
    // not silently turned into a lookup hit for the original pedigree.
    file.pedigree.canvas_hash = computeHash(JSON.stringify(file.pedigree.canvas_data));

    await expect(import_pedigree_native({ path: JSON.stringify(file) })).rejects.toThrow();
    expect(get_pedigree({ id: pedigreeId }).canvas_hash).toBe(canvasHash);
  });

  it("verifies shared cross-runtime golden-signed and rejects golden-tampered fixtures", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const signedRaw = fs.readFileSync(path.resolve(import.meta.dirname, "fixtures/golden-signed.ppro.json"), "utf8");
    const tamperedRaw = fs.readFileSync(
      path.resolve(import.meta.dirname, "fixtures/golden-tampered.ppro.json"),
      "utf8",
    );

    const parsedSigned = JSON.parse(signedRaw) as {
      pedigree: { canvas_hash: string };
      provenance: { creator_signature: string };
    };
    const imported = await import_pedigree_native({ path: signedRaw });
    expect(imported.canvas_hash).toBe(parsedSigned.pedigree.canvas_hash);
    expect(imported.creator_signature).toBe(parsedSigned.provenance.creator_signature);

    await expect(import_pedigree_native({ path: tamperedRaw })).rejects.toThrow(/does not match its recorded hash/);
  });

  it("preserves interview fields and empty values across export, validation, and import without losing signature", async () => {
    const interviewCanvas = {
      nodes: [
        {
          id: "p1",
          type: "female",
          affected: true,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "31",
          x: 100,
          y: 100,
          isPlaceholder: false,
          features: [
            { id: "f1", text: "Sensorineural hearing loss", hpoId: "HP:0000407", onsetAge: "14" },
            { id: "f2", text: "Retinitis pigmentosa" },
          ],
          interview: {
            statusUnknown: false,
            ageUnknown: false,
            featuresUnknown: false,
            sibsAsked: "done",
            childrenAsked: "none",
            parentsUnknown: false,
          },
        },
        {
          id: "p2",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "",
          age: "",
          x: 240,
          y: 100,
          isPlaceholder: true,
          features: [],
          interview: { statusUnknown: true, sibsAsked: "none" },
        },
        {
          id: "p3",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Aunt",
          age: "",
          x: 380,
          y: 100,
          interview: {},
        },
      ],
      edges: [{ id: "e1", type: "couple", sourceId: "p1", targetId: "p2" }],
      annotations: [],
      familyFeatureChips: [
        { text: "Sensorineural hearing loss", hpoId: "HP:0000407" },
        { text: "Retinitis pigmentosa" },
      ],
    };

    const jsonStr = JSON.stringify(interviewCanvas);
    const hash = computeHash(jsonStr);
    const sig = await signData(hash, keypair.privateKey);

    const created = create_pedigree({
      title: "Interview Provenance",
      canvas_data: jsonStr,
      creator_key: keypair.publicKey,
      creator_signature: sig,
    });
    const exported = export_pedigree_ppro({ pedigree_id: created.id, exporter_key: keypair.publicKey });
    // Delete the original row so import_pedigree_native cannot short-circuit on duplicate hash lookup.
    delete_pedigree({ id: created.id });

    const validated = validatePproExport(JSON.parse(exported));
    const validatedCanvas = validated.pedigree?.canvas_data as typeof interviewCanvas;
    expect(validatedCanvas.familyFeatureChips).toEqual(interviewCanvas.familyFeatureChips);
    expect(validatedCanvas.nodes[0]?.features).toEqual(interviewCanvas.nodes[0]?.features);
    expect(validatedCanvas.nodes[0]?.isPlaceholder).toBe(false);
    expect(validatedCanvas.nodes[0]?.interview).toEqual(interviewCanvas.nodes[0]?.interview);
    expect(validatedCanvas.nodes[1]?.isPlaceholder).toBe(true);
    expect(validatedCanvas.nodes[1]?.features).toEqual([]);
    expect(validatedCanvas.nodes[1]?.interview).toEqual({ statusUnknown: true, sibsAsked: "none" });
    expect(validatedCanvas.nodes[2]?.interview).toEqual({});

    const imported = await import_pedigree_native({ path: exported });
    expect(imported.canvas_hash).toBe(hash);
    expect(imported.creator_signature).toBe(sig);
    expect(JSON.parse(imported.canvas_data!)).toEqual(interviewCanvas);
  });

  it("preserves empty familyFeatureChips array across export, validation, and import without losing signature", async () => {
    const emptyChipsCanvas = {
      nodes: [
        {
          id: "n1",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "20",
          x: 100,
          y: 100,
        },
      ],
      edges: [],
      annotations: [],
      familyFeatureChips: [],
    };

    const jsonStr = JSON.stringify(emptyChipsCanvas);
    const hash = computeHash(jsonStr);
    const sig = await signData(hash, keypair.privateKey);

    const created = create_pedigree({
      title: "Empty Chips Provenance",
      canvas_data: jsonStr,
      creator_key: keypair.publicKey,
      creator_signature: sig,
    });
    const exported = export_pedigree_ppro({ pedigree_id: created.id, exporter_key: keypair.publicKey });
    delete_pedigree({ id: created.id });

    const validated = validatePproExport(JSON.parse(exported));
    expect((validated.pedigree?.canvas_data as typeof emptyChipsCanvas).familyFeatureChips).toEqual([]);

    const imported = await import_pedigree_native({ path: exported });
    expect(imported.canvas_hash).toBe(hash);
    expect(imported.creator_signature).toBe(sig);
    expect(JSON.parse(imported.canvas_data!)).toEqual(emptyChipsCanvas);
  });
});

import { validatePproExport } from "@workspace/browser-backend";
import { describe, it, expect } from "vitest";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";
import { parseCanvas } from "@/features/pedigree-editor/utils/helpers";

describe("Family interview schema in parseCanvas", () => {
  it("preserves features, isPlaceholder, interview metadata, and familyFeatureChips", () => {
    const raw = JSON.stringify({
      nodes: [
        {
          id: "p1",
          type: "female",
          affected: true,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "28",
          x: 100,
          y: 120,
          isPlaceholder: false,
          features: [
            { id: "f1", text: "Sensorineural hearing loss", hpoId: "HP:0000407", onsetAge: "12" },
            { id: "f2", text: "Pigmentary retinopathy" },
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
          id: "mgm",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "",
          age: "",
          x: 200,
          y: 0,
          isPlaceholder: true,
          features: [],
          interview: {
            statusUnknown: true,
            ageUnknown: true,
            featuresUnknown: true,
            sibsAsked: "unknown",
            childrenAsked: "unknown",
            parentsUnknown: true,
          },
        },
        {
          id: "p2",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Father",
          age: "",
          x: 300,
          y: 0,
          interview: {},
        },
      ],
      edges: [],
      annotations: [],
      familyFeatureChips: [{ text: "Sensorineural hearing loss", hpoId: "HP:0000407" }, { text: "Ataxia" }],
    });

    const parsed = parseCanvas(raw);

    expect(parsed.familyFeatureChips).toEqual([
      { text: "Sensorineural hearing loss", hpoId: "HP:0000407" },
      { text: "Ataxia" },
    ]);

    expect(parsed.nodes[0]).toMatchObject({
      id: "p1",
      isPlaceholder: false,
      features: [
        { id: "f1", text: "Sensorineural hearing loss", hpoId: "HP:0000407", onsetAge: "12" },
        { id: "f2", text: "Pigmentary retinopathy" },
      ],
      interview: {
        statusUnknown: false,
        ageUnknown: false,
        featuresUnknown: false,
        sibsAsked: "done",
        childrenAsked: "none",
        parentsUnknown: false,
      },
    });
    expect("hpoId" in (parsed.nodes[0]?.features?.[1] ?? {})).toBe(false);
    expect("onsetAge" in (parsed.nodes[0]?.features?.[1] ?? {})).toBe(false);

    expect(parsed.nodes[1]?.isPlaceholder).toBe(true);
    expect(parsed.nodes[1]?.features).toEqual([]);
    expect(parsed.nodes[1]?.interview).toEqual({
      statusUnknown: true,
      ageUnknown: true,
      featuresUnknown: true,
      sibsAsked: "unknown",
      childrenAsked: "unknown",
      parentsUnknown: true,
    });

    expect(parsed.nodes[2]?.interview).toEqual({});
    expect("features" in parsed.nodes[2]!).toBe(false);
    expect("isPlaceholder" in parsed.nodes[2]!).toBe(false);
  });

  it("preserves empty familyFeatureChips array when present", () => {
    const raw = JSON.stringify({
      nodes: [],
      edges: [],
      annotations: [],
      familyFeatureChips: [],
    });

    const parsed = parseCanvas(raw);
    expect(parsed.familyFeatureChips).toEqual([]);
  });

  it("adds no new keys to legacy canvases when interview fields are absent", () => {
    const legacyRaw = JSON.stringify({
      nodes: [
        {
          id: "n1",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Legacy Proband",
          age: "40",
          x: 100,
          y: 100,
          pinned: false,
        },
      ],
      edges: [],
      annotations: [],
    });

    const parsed = parseCanvas(legacyRaw);

    expect("familyFeatureChips" in parsed).toBe(false);
    expect("features" in parsed.nodes[0]!).toBe(false);
    expect("isPlaceholder" in parsed.nodes[0]!).toBe(false);
    expect("interview" in parsed.nodes[0]!).toBe(false);
    expect(JSON.stringify(parsed)).toBe(legacyRaw);
  });

  it("round-trips interview.sexUnknown through parseCanvas and validatePproExport", () => {
    const canvasPayload = {
      nodes: [
        {
          id: "p1",
          type: "unknown",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "",
          x: 100,
          y: 120,
          isPlaceholder: false,
          interview: {
            sexUnknown: true,
            statusUnknown: false,
          },
        },
        {
          id: "p2",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Mother",
          age: "",
          x: 200,
          y: 0,
          interview: {
            statusUnknown: true,
          },
        },
      ],
      edges: [],
      annotations: [],
    };

    const parsed = parseCanvas(JSON.stringify(canvasPayload));
    expect(parsed.nodes[0]?.interview).toEqual({ sexUnknown: true, statusUnknown: false });
    expect("sexUnknown" in (parsed.nodes[1]?.interview ?? {})).toBe(false);

    const validated = validatePproExport({
      format_version: "1.0",
      export_type: "pedigree",
      pedigree: {
        title: "SexUnknown Roundtrip",
        canvas_data: canvasPayload,
      },
      provenance: {
        creator_key: "pk",
        exported_at: "2026-12-14T12:00:00Z",
        exported_by_key: "pk",
      },
    });
    const validatedCanvas = validated.pedigree?.canvas_data as {
      nodes: Array<{ interview?: Record<string, unknown> }>;
    };
    expect(validatedCanvas.nodes[0]?.interview).toEqual({ sexUnknown: true, statusUnknown: false });
    expect("sexUnknown" in (validatedCanvas.nodes[1]?.interview ?? {})).toBe(false);
  });

  it("round-trips interview.statusAsked through parseCanvas and validatePproExport", () => {
    const canvasPayload = {
      nodes: [
        {
          id: "p1",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "",
          x: 100,
          y: 120,
          isPlaceholder: false,
          interview: {
            statusUnknown: true,
            statusAsked: true,
          },
        },
        {
          id: "p2",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Mother",
          age: "",
          x: 200,
          y: 0,
          interview: {
            statusUnknown: true,
          },
        },
      ],
      edges: [],
      annotations: [],
    };

    const parsed = parseCanvas(JSON.stringify(canvasPayload));
    expect(parsed.nodes[0]?.interview).toEqual({ statusUnknown: true, statusAsked: true });
    expect("statusAsked" in (parsed.nodes[1]?.interview ?? {})).toBe(false);

    const validated = validatePproExport({
      format_version: "1.0",
      export_type: "pedigree",
      pedigree: {
        title: "StatusAsked Roundtrip",
        canvas_data: canvasPayload,
      },
      provenance: {
        creator_key: "pk",
        exported_at: "2026-12-14T12:00:00Z",
        exported_by_key: "pk",
      },
    });
    const validatedCanvas = validated.pedigree?.canvas_data as {
      nodes: Array<{ interview?: Record<string, unknown> }>;
    };
    expect(validatedCanvas.nodes[0]?.interview).toEqual({ statusUnknown: true, statusAsked: true });
    expect("statusAsked" in (validatedCanvas.nodes[1]?.interview ?? {})).toBe(false);
  });
});

describe("getNodeFeatures", () => {
  it("returns node.features when present", () => {
    const features = [{ id: "f1", text: "Sensorineural hearing loss", hpoId: "HP:0000407", onsetAge: "12" }];
    expect(getNodeFeatures({ features, condition: "Ignored legacy summary" })).toEqual(features);
  });

  it("falls back to legacy condition when features is absent and condition is non-empty", () => {
    expect(getNodeFeatures({ condition: "Marfan syndrome" })).toEqual([
      { id: "legacy-condition", text: "Marfan syndrome" },
    ]);
  });

  it("returns empty array when features is empty even if legacy condition is set, or when both are absent", () => {
    expect(getNodeFeatures({ features: [], condition: "Marfan syndrome" })).toEqual([]);
    expect(getNodeFeatures({ condition: "   " })).toEqual([]);
    expect(getNodeFeatures({})).toEqual([]);
  });
});

describe("syncConditionSummary", () => {
  it("writes a concise comma-joined summary string or undefined when empty", () => {
    expect(syncConditionSummary([])).toBeUndefined();
    expect(syncConditionSummary(undefined)).toBeUndefined();
    expect(
      syncConditionSummary([
        { id: "1", text: "Hearing loss" },
        { id: "2", text: "Retinitis pigmentosa" },
      ]),
    ).toBe("Hearing loss, Retinitis pigmentosa");
  });
});

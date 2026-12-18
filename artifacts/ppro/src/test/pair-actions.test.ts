import { describe, expect, it } from "vitest";
import { familyB } from "./fixtures/family-b";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { formatInbreedingFraction } from "@/features/pedigree-editor/interview-studio/interview-batch-mutations";
import {
  describePair,
  linkPairAsCouple,
  pairDescriptionKey,
  setPairUnionStatus,
} from "@/features/pedigree-editor/interview-studio/pair-actions";
import { makeSiblingSpace } from "@/features/pedigree-editor/utils/sibling-space";
import { validatePedigree } from "@/lib/validate-pedigree";

describe("Review fixes: advisories, placeholders, tiny coefficients", () => {
  it("allows an avuncular union but surfaces the validator's elevated-risk advisory", () => {
    // II5 is III2's maternal uncle (III2's mother II4 is II5's sister).
    const pair = describePair(familyB(), "II5", "III2");
    expect(pair.canLink).toEqual({ ok: true });
    expect(pair.advisories.join(" ")).toMatch(/Avuncular union/);
  });

  it("treats ancestors shared only through placeholders as consanguineous, like the editor does", () => {
    const base = familyB();
    const unconfirmed = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === "I3" || n.id === "I4" ? { ...n, isPlaceholder: true } : n)),
    };
    const pair = describePair(unconfirmed, "III4", "III5");
    expect(pair.sharedAncestry).toBe(true);

    const linked = linkPairAsCouple(unconfirmed, "III4", "III5");
    expect(linked.ok).toBe(true);
    if (!linked.ok) return;
    expect(linked.consanguineous).toBe(true);
    const edge = linked.canvas.edges.find((e) => e.sourceId === "III4" && e.targetId === "III5");
    expect(edge?.type).toBe("consanguinity");
  });

  it("reports the child's F from the actual link result", () => {
    const linked = linkPairAsCouple(familyB(), "III4", "III5");
    expect(linked).toMatchObject({ ok: true, kinshipLabel: "1/16", consanguineous: true });
  });

  it("never rounds a real but tiny coefficient down to 0", () => {
    expect(formatInbreedingFraction(0.00001)).toBe("<0.0001");
    expect(formatInbreedingFraction(0)).toBe("0");
    expect(formatInbreedingFraction(1 / 16)).toBe("1/16");
  });
});

describe("Making room for a new sibling", () => {
  it("keeps the source's descendants and the partners they married in place, shifting only others", () => {
    const G = NODE_GAP;
    const node = (id: string, x: number, gen: number) =>
      ({ id, type: "male", x, y: 120 * (gen + 1) }) as unknown as PedigreeNode;
    const canvas = {
      nodes: [node("S", 100, 1), node("K", 200, 2), node("Sp", 300, 2), node("U", 300, 1), node("UK", 400, 2)],
      edges: [
        { id: "pc", type: "parent-child", sourceId: "S", targetId: "K" },
        { id: "c", type: "couple", sourceId: "K", targetId: "Sp" },
        { id: "pu", type: "parent-child", sourceId: "U", targetId: "UK" },
      ],
      annotations: [],
    } as unknown as CanvasData;
    const shifted = makeSiblingSpace(canvas, "S", 100 + G, G);
    const x = (id: string) => shifted.find((n) => n.id === id)!.x;
    expect(x("K")).toBe(200);
    expect(x("Sp")).toBe(300); // stays beside K: couples remain rigid
    expect(x("U")).toBeCloseTo(300 + G, 5);
    expect(x("UK")).toBeCloseTo(400 + G, 5);
  });
});

describe("Two-person facts used by the Studio pair actions", () => {
  it("recognises full siblings, existing twins and opposite sexes", () => {
    const base = familyB();
    const siblings = describePair(base, "III2", "III3");
    expect(siblings.fullSiblings).toBe(true);
    expect(siblings.twinType).toBeNull();
    expect(siblings.oppositeSex).toBe(false);

    const twinned = {
      ...base,
      edges: base.edges.map((e) =>
        e.type === "parent-child" && (e.targetId === "III2" || e.targetId === "III3")
          ? { ...e, twinGroup: "tw1", twinType: "m" as const }
          : e,
      ),
    };
    expect(describePair(twinned, "III2", "III3").twinType).toBe("m");

    const unknownSex = describePair(base, "III1", "III2");
    expect(unknownSex.oppositeSex).toBe(false);
    expect(describePair(base, "III4", "III5").fullSiblings).toBe(false);
    expect(describePair(base, "III4", "III5").oppositeSex).toBe(true);
  });

  it("reports the union type of existing partners", () => {
    expect(describePair(familyB(), "II3", "II4").unionType).toBe("couple");
    expect(describePair(familyB(), "III4", "III5").unionType).toBeNull();
  });
});

describe("Setting a union to together, separated or divorced", () => {
  it("changes only that couple's line and leaves others alone", () => {
    const base = familyB();
    const divorced = setPairUnionStatus(base, "II4", "II3", "divorced");
    expect(describePair(divorced, "II3", "II4").unionType).toBe("divorced");
    expect(describePair(divorced, "II5", "II6").unionType).toBe("couple");
    const together = setPairUnionStatus(divorced, "II3", "II4", "couple");
    expect(describePair(together, "II3", "II4").unionType).toBe("couple");
  });

  it("keeps a consanguineous union's double line and ignores non-partners", () => {
    const linked = linkPairAsCouple(familyB(), "III4", "III5");
    if (!linked.ok) throw new Error("expected link");
    expect(setPairUnionStatus(linked.canvas, "III4", "III5", "divorced")).toBe(linked.canvas);
    const base = familyB();
    expect(setPairUnionStatus(base, "II1", "II6", "divorced")).toBe(base);
  });
});

describe("Describing two selected people", () => {
  it("names paternal first cousins in English and Arabic from each side, with F for their children", () => {
    const pair = describePair(familyB(), "III4", "III5");
    expect(pair.bToA).toEqual({ en: "First cousin", ar: "بنت العم" });
    expect(pair.aToB).toEqual({ en: "First cousin", ar: "ابن العم" });
    expect(pair.via.map((n) => n.id)).toEqual(["II5", "I3", "II7"]);
    expect(pair.kinship).toBeCloseTo(1 / 16, 6);
    expect(pair.kinshipLabel).toBe("1/16");
    expect(pair.partners).toBe(false);
    expect(pair.canLink).toEqual({ ok: true });
  });

  it("reports unrelated people as having no shared ancestry", () => {
    const pair = describePair(familyB(), "II1", "II6");
    expect(pair.kinship).toBe(0);
    expect(pair.kinshipLabel).toBeNull();
    expect(pair.canLink).toEqual({ ok: true });
  });

  it("refuses sibling and parent-child couples with the validator's reason", () => {
    const siblings = describePair(familyB(), "III1", "III2");
    expect(siblings.canLink.ok).toBe(false);
    const parentChild = describePair(familyB(), "II3", "III1");
    expect(parentChild.canLink.ok).toBe(false);
  });
});

describe("Linking two selected people as a couple", () => {
  it("draws a consanguinity line between first cousins with nobody standing between them", () => {
    const base = familyB();
    const result = linkPairAsCouple(base, "III4", "III5");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.consanguineous).toBe(true);

    const link = result.canvas.edges.find(
      (e) => (e.sourceId === "III4" && e.targetId === "III5") || (e.sourceId === "III5" && e.targetId === "III4"),
    );
    expect(link?.type).toBe("consanguinity");

    const a = result.canvas.nodes.find((n) => n.id === "III4")!;
    const b = result.canvas.nodes.find((n) => n.id === "III5")!;
    expect(a.y).toBe(b.y);
    // Each cousin stays under their own parents, so the double line may span a little,
    // but no other person may stand between the partners.
    const [lo, hi] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const between = result.canvas.nodes.filter((n) => n.y === a.y && n.x > lo + 1 && n.x < hi - 1);
    expect(between).toEqual([]);

    const errorsBefore = validatePedigree(base).issues.filter((i) => i.severity === "error").length;
    const errorsAfter = validatePedigree(result.canvas).issues.filter((i) => i.severity === "error").length;
    expect(errorsAfter).toBe(errorsBefore);
  });

  it("uses a plain couple line for unrelated people", () => {
    const result = linkPairAsCouple(familyB(), "II1", "II6");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.consanguineous).toBe(false);
    expect(result.canvas.edges.some((e) => e.type === "couple" && e.sourceId === "II1" && e.targetId === "II6")).toBe(
      true,
    );
  });

  it("leaves the pedigree untouched when the pairing is not allowed or already exists", () => {
    const base = familyB();
    const siblings = linkPairAsCouple(base, "III1", "III2");
    expect(siblings.ok).toBe(false);
    expect(siblings.canvas).toBe(base);

    const existing = linkPairAsCouple(base, "II3", "II4");
    expect(existing).toMatchObject({ ok: false, reason: "They are already linked as a couple." });
  });
});

describe("Twins, linking and the cached description", () => {
  it("treats people with the same recorded parents as siblings, even with only one recorded", () => {
    const base = familyB();
    const without = (parent: string, child: string) => ({
      ...base,
      edges: base.edges.filter((e) => !(e.sourceId === parent && e.targetId === child)),
    });
    // III2 and III3 both keep only their father.
    const fatherOnly = {
      ...base,
      edges: base.edges.filter((e) => !(e.sourceId === "II4" && ["III2", "III3"].includes(e.targetId))),
    };
    expect(describePair(fatherOnly, "III2", "III3").fullSiblings).toBe(true);
    // One has both parents and the other only one: they may be half-siblings.
    expect(describePair(without("II4", "III3"), "III2", "III3").fullSiblings).toBe(false);
  });

  it("links a pair without moving people outside their two households", () => {
    const base = familyB();
    // An unrelated couple drawn on top of each other, which a whole-pedigree layout would separate.
    const stranger = (id: string, type: "male" | "female") => ({
      ...base.nodes[0]!,
      id,
      type,
      x: 30 * NODE_GAP,
      proband: false,
    });
    const messy: CanvasData = {
      ...base,
      // Moved right, clear of the left margin the layout always enforces.
      nodes: [
        ...base.nodes.map((n) => ({ ...n, x: n.x + 3 * NODE_GAP })),
        stranger("S1", "male"),
        stranger("S2", "female"),
      ],
      edges: [...base.edges, { id: "c_S1_S2", type: "couple", sourceId: "S1", targetId: "S2" }],
    };
    const result = linkPairAsCouple(messy, "III4", "III5");
    expect(result.ok).toBe(true);
    const at = (canvas: CanvasData, id: string) => canvas.nodes.find((n) => n.id === id)!;
    for (const id of ["S1", "S2", "II1", "II3", "III1"]) {
      expect(at(result.canvas, id).x, id).toBeCloseTo(at(messy, id).x, 6);
      expect(at(result.canvas, id).y, id).toBeCloseTo(at(messy, id).y, 6);
    }
  });

  it("recomputes the description after a rename, but not after a move", () => {
    const base = familyB();
    const edit = (change: Partial<PedigreeNode>) => ({
      ...base,
      nodes: base.nodes.map((n) => (n.id === "II5" ? { ...n, ...change } : n)),
    });
    expect(pairDescriptionKey(edit({ label: "Khaled" }))).not.toBe(pairDescriptionKey(base));
    expect(pairDescriptionKey(edit({ x: 9999 }))).toBe(pairDescriptionKey(base));
  });
});

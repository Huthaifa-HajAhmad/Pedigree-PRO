import { describe, expect, it } from "vitest";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { buildInitialSiblings, parseDobTime, sortByDob } from "@/features/pedigree-editor/overlay/add-sibling/sibling-order";
import { sexLabelOf, traitLabelsOf } from "@/features/pedigree-editor/overlay/add-sibling/staged-labels";
import type { SiblingEntry } from "@/features/pedigree-editor/overlay/add-sibling/types";

const sib = (id: string, dob: string, extra: Partial<SiblingEntry> = {}): SiblingEntry => ({
  id, type: "male", dob, affected: false, carrier: false, deceased: false, proband: false, condition: "", ...extra,
});

describe("parseDobTime", () => {
  it("reads a date, and treats a missing or unreadable date as last", () => {
    expect(parseDobTime("2000-01-02")).toBe(new Date("2000-01-02").getTime());
    expect(parseDobTime("")).toBe(Infinity);
    expect(parseDobTime(undefined)).toBe(Infinity);
    expect(parseDobTime("not a date")).toBe(Infinity);
  });
});

describe("sortByDob", () => {
  it("orders oldest first, undated rows last, and leaves the input untouched", () => {
    const input = [sib("c", ""), sib("b", "2001-05-01"), sib("a", "1999-12-31")];
    expect(sortByDob(input).map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(input.map((s) => s.id)).toEqual(["c", "b", "a"]);
  });
});

describe("buildInitialSiblings", () => {
  const source = {
    id: "src", type: "female", label: "Ann", dob: "1990-01-01", affected: true, carrier: false, deceased: false,
    proband: true, condition: "Asthma",
  } as unknown as PedigreeNode;

  it("starts with the source person, flagged as the source, plus one blank sibling", () => {
    const list = buildInitialSiblings(source);
    expect(list).toHaveLength(2);
    const sourceRow = list.find((s) => s.isSource);
    expect(sourceRow).toMatchObject({ id: "src", type: "female", dob: "1990-01-01", affected: true, proband: true, condition: "Asthma" });
  });

  it("treats a stillbirth or pregnancy source as an unknown sex", () => {
    const sab = { ...source, type: "sab" } as unknown as PedigreeNode;
    expect(buildInitialSiblings(sab).find((s) => s.isSource)?.type).toBe("unknown");
  });
});

describe("staged sibling labels", () => {
  it("names the sex of a sibling", () => {
    expect(sexLabelOf("male")).toBe("Male");
    expect(sexLabelOf("female")).toBe("Female");
    expect(sexLabelOf("unknown")).toBe("Unknown");
    expect(sexLabelOf("sab")).toBe("Unknown");
  });

  it("lists each trait in display order and nothing for a normal sibling", () => {
    expect(traitLabelsOf(sib("x", "", { proband: true, affected: true, deceased: true }))).toEqual(["Affected", "Deceased", "Proband"]);
    expect(traitLabelsOf(sib("y", ""))).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { affectedFromStatus, getPhenotypeStatus } from "@/lib/risk-phenotype";

// Older pedigrees store only `affected`, so their status must be derived without changing what it means.
describe("getPhenotypeStatus", () => {
  it("reads an affected person as affected", () => {
    expect(getPhenotypeStatus({ type: "male", affected: true })).toBe("affected");
  });

  it("reads a person who is not affected as unaffected, as older pedigrees always meant", () => {
    expect(getPhenotypeStatus({ type: "female", affected: false })).toBe("unaffected");
  });

  it("reads a pregnancy or miscarriage with no stored status as unknown", () => {
    expect(getPhenotypeStatus({ type: "pregnancy", affected: false })).toBe("unknown");
    expect(getPhenotypeStatus({ type: "sab", affected: false })).toBe("unknown");
  });

  it("lets a stored unknown status refine an unaffected person", () => {
    expect(getPhenotypeStatus({ type: "male", affected: false, phenotypeStatus: "unknown" })).toBe("unknown");
    expect(getPhenotypeStatus({ type: "male", affected: false, phenotypeStatus: "unaffected" })).toBe("unaffected");
  });

  // The affected flag is set by older editor controls and must never be overridden by a stale stored status.
  it("keeps an affected flag even when the stored status was left at unknown", () => {
    expect(getPhenotypeStatus({ type: "male", affected: true, phenotypeStatus: "unknown" })).toBe("affected");
    expect(getPhenotypeStatus({ type: "male", affected: false, phenotypeStatus: "affected" })).toBe("unaffected");
  });
});

describe("affectedFromStatus", () => {
  it("is true only for the affected status, so the flag and the status never disagree", () => {
    expect(affectedFromStatus("affected")).toBe(true);
    expect(affectedFromStatus("unaffected")).toBe(false);
    expect(affectedFromStatus("unknown")).toBe(false);
  });
});

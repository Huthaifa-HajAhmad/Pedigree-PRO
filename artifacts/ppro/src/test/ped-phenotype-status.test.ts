import { describe, expect, it } from "vitest";
import { parseFile } from "@/lib/import-pedigree";
import { getPhenotypeStatus } from "@/lib/risk-phenotype";

// PLINK PED phenotype codes: 0 = missing (not examined), 1 = unaffected, 2 = affected.
// Columns: family, individual, father, mother, sex, phenotype.
const ped = [
  "FAM1 A 0 0 1 2",
  "FAM1 B 0 0 2 1",
  "FAM1 C 0 0 1 0",
  "FAM1 D A B 2 -9",
].join("\n");

describe("PED phenotype codes become recorded statuses", () => {
  const nodes = parseFile(ped, "family.ped").canvasData.nodes;
  const byRaw = (raw: string) => nodes.find((n) => n.id.startsWith(`n_${raw}_`));

  it("maps 2 to affected, 1 to unaffected and 0 (or any other code) to unknown", () => {
    expect(byRaw("A")?.phenotypeStatus).toBe("affected");
    expect(byRaw("B")?.phenotypeStatus).toBe("unaffected");
    expect(byRaw("C")?.phenotypeStatus).toBe("unknown");
    expect(byRaw("D")?.phenotypeStatus).toBe("unknown");
  });

  it("keeps the affected flag in step with the status", () => {
    expect(byRaw("A")?.affected).toBe(true);
    expect(byRaw("B")?.affected).toBe(false);
    expect(byRaw("C")?.affected).toBe(false);
  });

  it("reads each imported person back as the status the file gave", () => {
    expect(getPhenotypeStatus(byRaw("C") ?? { type: "male", affected: false })).toBe("unknown");
    expect(getPhenotypeStatus(byRaw("B") ?? { type: "male", affected: false })).toBe("unaffected");
  });
});

// The recorded phenotype of a person: affected, unaffected, or not examined ("unknown").
export type PhenotypeStatus = "affected" | "unaffected" | "unknown";

// The fields a node must have to say what its phenotype is.
export interface PhenotypeFields {
  type: string;
  affected: boolean;
  phenotypeStatus?: PhenotypeStatus;
}

// The `affected` flag is checked first, because every older editor control sets only that flag. A person whose
// flag is off is "unaffected", unless a stored status says "unknown" (not examined). Without a stored status,
// a pregnancy or miscarriage is "unknown" (nobody examined them), and anyone else is "unaffected", as older pedigrees meant.
export function getPhenotypeStatus(node: PhenotypeFields): PhenotypeStatus {
  if (node.affected) return "affected";
  if (node.phenotypeStatus === "unknown") return "unknown";
  if (node.phenotypeStatus === undefined && (node.type === "pregnancy" || node.type === "sab")) return "unknown";
  return "unaffected";
}

// The `affected` flag that goes with a status. Only "affected" sets it, so the two never disagree.
export function affectedFromStatus(status: PhenotypeStatus): boolean {
  return status === "affected";
}

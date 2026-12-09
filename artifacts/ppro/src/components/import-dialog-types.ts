import type { ProvenanceOutcome } from "@/components/steps/SummaryStep";

export type Step = "upload" | "preview" | "importing" | "done";
export type ImportMode = "ped" | "ppro";

/** A .ppro file read from disk, before the checked import runs. */
export interface PproFile {
  content: string;
  hasSignature: boolean;
}

/** The pedigree a checked .ppro import created, with what its signature check found. */
export interface ImportedPedigree {
  id: number;
  title: string;
  outcome: ProvenanceOutcome;
}

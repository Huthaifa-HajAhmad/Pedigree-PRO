import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { SiblingEntry } from "./types";

/** The word shown for a sibling's sex in the staged list. */
export function sexLabelOf(type: PedigreeNode["type"]): string {
  return type === "male" ? "Male" : type === "female" ? "Female" : "Unknown";
}

/** The trait words that apply to one sibling, in display order. */
export function traitLabelsOf(sibling: SiblingEntry): string[] {
  return [
    sibling.affected && "Affected",
    sibling.carrier && "Carrier",
    sibling.deceased && "Deceased",
    sibling.proband && "Proband",
  ].filter((label): label is string => Boolean(label));
}

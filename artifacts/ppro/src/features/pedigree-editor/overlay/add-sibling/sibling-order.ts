import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { makeSibling, type SiblingEntry } from "./types";

/** Date of birth as a number for sorting. Missing or unreadable dates sort last. */
export function parseDobTime(dob?: string): number {
  if (!dob) return Infinity;
  const t = new Date(dob).getTime();
  return isNaN(t) ? Infinity : t;
}

/** A copy of the list, ordered oldest first by date of birth. */
export function sortByDob(list: SiblingEntry[]): SiblingEntry[] {
  return [...list].sort((a, b) => parseDobTime(a.dob) - parseDobTime(b.dob));
}

/** The starting list: the source person plus one blank new sibling, ordered by date of birth. */
export function buildInitialSiblings(sourceNode: PedigreeNode): SiblingEntry[] {
  const sameAsSource = sourceNode.type === "sab" || sourceNode.type === "pregnancy" ? "unknown" : sourceNode.type;
  const sourceEntry: SiblingEntry = {
    id: sourceNode.id,
    type: sameAsSource,
    dob: sourceNode.dob || "",
    affected: !!sourceNode.affected,
    carrier: !!sourceNode.carrier,
    deceased: !!sourceNode.deceased,
    proband: !!sourceNode.proband,
    condition: sourceNode.condition || "",
    isSource: true,
  };
  return sortByDob([sourceEntry, makeSibling(sameAsSource)]);
}

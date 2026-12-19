import type { PedigreeNode } from "../canvas/types";

export const units = [
  ["Years", ""],
  ["Months", "m"],
  ["Weeks", "w"],
  ["Days", "d"],
] as const;
export type AgeUnit = (typeof units)[number][1];
// The queue uses 18 years as a prompt threshold, not a restriction on manual entry.
const adultDays = 18 * 365.25;
const adultAge: Record<AgeUnit, number> = { "": 18, m: 18 * 12, w: adultDays / 7, d: adultDays };

export function splitAge(age: string) {
  const value = age.trim().replace(/^d\.\s*/i, "");
  const parts = value.match(/^(~?\s*\d+(?:\.\d+)?)\s*(d(?:ays?)?|w(?:ks?|eeks?)?|m(?:os?|onths?)?|y(?:rs?|ears?)?)?$/i);
  const suffix = parts?.[2]?.[0]?.toLowerCase();
  const unit: AgeUnit = suffix === "d" || suffix === "w" || suffix === "m" ? suffix : "";
  return { value: parts?.[1] ?? value, unit };
}

export function askAboutChildren(node: PedigreeNode) {
  if (node.type === "pregnancy" || node.type === "sab" || node.stillbirth) return false;
  if (node.interview?.ageUnknown) return true;
  const { value, unit } = splitAge(node.age ?? "");
  const numeric = value.replace(/^~\s*/, "").replace(/^(\d+)s$/, "$1");
  return !numeric || Number.isNaN(Number(numeric)) || Number(numeric) >= adultAge[unit];
}

export function qualifiedAge(value: string, unit: AgeUnit, deceased: boolean) {
  if (!value) return "";
  return (deceased ? "d. " : "") + value + unit;
}

export function toggleDeceased(node: PedigreeNode): PedigreeNode {
  const deceased = !node.deceased;
  const value = node.age?.trim().replace(/^d\.\s*/i, "") ?? "";
  return { ...node, deceased, age: qualifiedAge(value, "", deceased), isPlaceholder: false };
}

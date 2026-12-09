// The age text shown under a person. An age that already ends in "m" (months) or "y" (years) is shown as typed.
// A bare number gets "y" added, so "45" shows as "45y".
export function formatAgeLabel(age: string): string {
  const lower = age.toLowerCase();
  return lower.endsWith("m") || lower.endsWith("y") ? age : `${age}y`;
}

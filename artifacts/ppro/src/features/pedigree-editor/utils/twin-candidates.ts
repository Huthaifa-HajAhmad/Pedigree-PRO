/** Returns a copy of the set with each id added if absent, or removed if present. */
export function toggleTwinCandidates(current: ReadonlySet<string>, ids: string[]): Set<string> {
  const next = new Set(current);
  for (const id of ids) {
    if (next.has(id)) next.delete(id);
    else next.add(id);
  }
  return next;
}

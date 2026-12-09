export interface KinshipEdge { type: string; sourceId: string; targetId: string }

// Each person's listed parents. An edge to or from a person who is not in `nodes` (a deleted person)
// is skipped, so that missing parent counts as unknown. Returns null for duplicate ids or more than two parents.
function listParents(nodes: { id: string }[], edges: KinshipEdge[]): Map<string, string[]> | null {
  const parents = new Map(nodes.map(n => [n.id, [] as string[]]));
  if (parents.size !== nodes.length) return null;
  for (const edge of edges) {
    if (edge.type !== "parent-child") continue;
    const list = parents.get(edge.targetId);
    if (!list || !parents.has(edge.sourceId)) continue;
    if (!list.includes(edge.sourceId)) list.push(edge.sourceId);
    if (list.length > 2) return null;
  }
  return parents;
}

// Founders and missing parents are assumed unrelated and not inbred.
export function autosomalKinship(nodes: { id: string }[], edges: KinshipEdge[]): Map<string, Map<string, number>> | null {
  const parents = listParents(nodes, edges);
  if (!parents) return null;
  const remaining = new Set(parents.keys());
  const order: string[] = [];
  while (remaining.size) {
    const ready = [...remaining].filter(id => parents.get(id)!.every(parent => !remaining.has(parent)));
    if (!ready.length) return null;
    for (const id of ready) { remaining.delete(id); order.push(id); }
  }
  const table = new Map<string, Map<string, number>>();
  const get = (a: string | undefined, b: string | undefined) => a && b ? (table.get(a)?.get(b) ?? 0) : 0;
  for (const id of order) {
    const [p, q] = parents.get(id)!;
    const row = new Map<string, number>();
    for (const previous of table.keys()) {
      const value = (get(p, previous) + get(q, previous)) / 2;
      row.set(previous, value);
      table.get(previous)!.set(id, value);
    }
    row.set(id, (1 + get(p, q)) / 2);
    table.set(id, row);
  }
  return table;
}

// X kinship is the chance that randomly chosen X copies are identical by descent.
// A male has one X copy; a female has two. Missing founders are unrelated.
export function xLinkedKinship(nodes: { id: string; type: string }[], edges: KinshipEdge[]): Map<string, Map<string, number>> | null {
  if (nodes.some(n => n.type !== "male" && n.type !== "female")) return null;
  const order = autosomalKinship(nodes, edges);
  if (!order) return null;
  const sexes = new Map(nodes.map(n => [n.id, n.type]));
  // Already validated by autosomalKinship above, so the list is never null here.
  const parents = listParents(nodes, edges)!;
  const table = new Map<string, Map<string, number>>();
  const get = (a: string | undefined, b: string | undefined) => a && b ? (table.get(a)?.get(b) ?? 0) : 0;
  for (const id of order.keys()) {
    const list = parents.get(id)!;
    const mothers = list.filter(p => sexes.get(p) === "female");
    const fathers = list.filter(p => sexes.get(p) === "male");
    if (mothers.length > 1 || fathers.length > 1) return null;
    const mother = mothers[0], father = fathers[0];
    const male = sexes.get(id) === "male";
    const row = new Map<string, number>();
    for (const previous of table.keys()) {
      const value = male ? get(mother, previous) : (get(mother, previous) + get(father, previous)) / 2;
      row.set(previous, value);
      table.get(previous)!.set(id, value);
    }
    row.set(id, male ? 1 : (1 + get(mother, father)) / 2);
    table.set(id, row);
  }
  return table;
}

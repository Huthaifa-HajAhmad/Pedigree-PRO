import type { CanvasData, PedigreeNode } from "../canvas/types";

type Link = "up" | "down" | "partner" | "former";
type Step = { node: PedigreeNode; link: Link };
type Path = Step[];
type Term = { en: string; ar: string };
const term = (en: string, ar: string): Term => ({ en, ar });
const names = {
  up: ["Father", "Mother", "Parent", "أب", "أم", "أحد الوالدين"],
  down: ["Son", "Daughter", "Child", "ابن", "بنت", "ابن أو بنت"],
  sibling: ["Brother", "Sister", "Sibling", "أخ", "أخت", "أخ أو أخت"],
  grandparent: ["Grandfather", "Grandmother", "Grandparent", "جد", "جدة", "جد أو جدة"],
  grandchild: ["Grandson", "Granddaughter", "Grandchild", "حفيد", "حفيدة", "حفيد أو حفيدة"],
  paternal: ["Paternal uncle", "Paternal aunt", "Father’s sibling", "عم", "عمة", "عم أو عمة"],
  maternal: ["Maternal uncle", "Maternal aunt", "Mother’s sibling", "خال", "خالة", "خال أو خالة"],
  relative: ["Uncle", "Aunt", "Parent’s sibling", "عم أو خال", "عمة أو خالة", "أخ أو أخت أحد الوالدين"],
  nephew: ["Nephew", "Niece", "Sibling’s child", "ابن", "بنت", "ابن أو بنت"],
};
function gender(node: PedigreeNode) {
  return node.type === "male" ? 0 : node.type === "female" ? 1 : 2;
}
function name(key: keyof typeof names, node: PedigreeNode) {
  const i = gender(node);
  return term(names[key][i]!, names[key][i + 3]!);
}
function simple({ node, link }: Step) {
  if (link === "partner") return term("Partner", "شريك الحياة");
  if (link === "former") return term("Former partner", "شريك سابق");
  return name(link, node);
}

function collateral(path: Path, side: "maternal" | "paternal" | "relative") {
  const relative = path[2]!.node;
  const label = name(side, relative);
  if (path.length === 3) return label;
  const child = path[3]!.node;
  if (side === "relative" || gender(relative) === 2 || gender(child) === 2)
    return term("First cousin", "ابن أو بنت أحد الأعمام أو الأخوال أو العمات أو الخالات");
  return term("First cousin", name("down", child).ar + " ال" + label.ar);
}

function describe(path: Path, half: boolean) {
  const last = path.at(-1)!;
  const first = path[0]!.node;
  const side = first.type === "female" ? "maternal" : first.type === "male" ? "paternal" : "relative";
  const key = path.map((s) => (s.link === "up" ? "u" : s.link === "down" ? "d" : "p")).join("");
  if (path.length === 1) return simple(last);
  switch (key) {
    case "uu": {
      const label = name("grandparent", last.node);
      if (side === "relative") return label;
      return term(
        (side === "maternal" ? "Maternal " : "Paternal ") + label.en.toLowerCase(),
        label.ar + (side === "maternal" ? " من جهة الأم" : " من جهة الأب"),
      );
    }
    case "dd":
      return name("grandchild", last.node);
    case "ud": {
      const label = name("sibling", last.node);
      if (!half) return label;
      const halfAr =
        last.node.type === "female"
          ? label.ar + " غير شقيقة"
          : last.node.type === "male"
            ? label.ar + " غير شقيق"
            : "أخ أو أخت من أحد الوالدين";
      return term("Half-" + label.en.toLowerCase(), halfAr);
    }
    case "uud":
    case "uudd":
      return collateral(path, side);
    case "udd": {
      const label = name("nephew", last.node);
      const sibling = path[1]!.node;
      return term(
        label.en,
        label.ar + (sibling.type === "male" ? " الأخ" : sibling.type === "female" ? " الأخت" : " الأخ أو الأخت"),
      );
    }
    case "uuuddd":
      return term("Second cousin", "قرابة عبر جدّ أكبر مشترك");
    default:
      return term(path.map((s) => simple(s).en).join(" → "), path.map((s) => simple(s).ar).join(" ← "));
  }
}

function indexFamily(canvas: CanvasData) {
  const nodes = new Map(canvas.nodes.map((n) => [n.id, n]));
  const links = new Map(canvas.nodes.map((n) => [n.id, [] as Step[]]));
  for (const edge of canvas.edges) {
    const a = nodes.get(edge.sourceId),
      b = nodes.get(edge.targetId);
    if (!a || !b) continue;
    const partner = edge.type === "divorced" || edge.type === "separated" ? "former" : "partner";
    links.get(a.id)!.push({ node: b, link: edge.type === "parent-child" ? "down" : partner });
    links.get(b.id)!.push({ node: a, link: edge.type === "parent-child" ? "up" : partner });
  }
  return links;
}

// Prefer a shared ancestor over a shortcut through a marriage.
function pathsFrom(links: Map<string, Step[]>, id: string, familyOnly: boolean) {
  const queue = [{ id, path: [] as Path }];
  const paths = new Map<string, Path>();
  const seen = new Set([id]);
  for (const item of queue) {
    for (const step of links.get(item.id) ?? []) {
      if (familyOnly && step.link !== "down" && step.link !== "up") continue;
      if (familyOnly && step.link === "up" && item.path.at(-1)?.link === "down") continue;
      const next = step.node.id;
      if (seen.has(next)) continue;
      seen.add(next);
      const path = [...item.path, step];
      paths.set(next, path);
      queue.push({ id: next, path });
    }
  }
  return paths;
}

function parentIndex(links: Map<string, Step[]>) {
  return (id: string) =>
    links
      .get(id)
      ?.filter((s) => s.link === "up")
      .map((s) => s.node.id) ?? [];
}

export function familyRelations(canvas: CanvasData, source: string) {
  const links = indexFamily(canvas);
  const family = pathsFrom(links, source, true);
  const rows = new Map<string, Term & { path: PedigreeNode[]; also?: Term }>();
  const parents = parentIndex(links);
  const own = parents(source);
  for (const [id, shortest] of pathsFrom(links, source, false)) {
    const path = family.get(id) ?? shortest;
    const other = parents(id);
    const half = own.length === 2 && other.length === 2 && other.filter((p) => own.includes(p)).length === 1;
    const also = shortest.length === 1 && path.length > 1 ? simple(shortest[0]!) : undefined;
    rows.set(id, { ...describe(path, half), path: path.map((s) => s.node), also });
  }
  return rows;
}

export type Connection = { path: PedigreeNode[]; steps: Term[]; label: Term };

// Shortest-first simple-path enumeration (each person appears at most once per route).
// Pauses at a work budget so large cyclic branches stay responsive.
export function* connectionBatches(canvas: CanvasData, source: string, target: string, pageSize = 8) {
  const links = indexFamily(canvas);
  if (!links.has(source) || !links.has(target) || source === target) return;
  const distance = new Map([[target, 0]]);
  for (const [id, depth] of distance) {
    for (const { node } of links.get(id)!) if (!distance.has(node.id)) distance.set(node.id, depth + 1);
  }
  if (!distance.has(source)) return;
  for (const list of links.values()) list.sort((a, b) => distance.get(a.node.id)! - distance.get(b.node.id)!);
  const parents = parentIndex(links);
  const from = parents(source),
    to = parents(target);
  const half = from.length === 2 && to.length === 2 && from.filter((id) => to.includes(id)).length === 1;

  let page: Connection[] = [];
  for (const route of routesByLength(links, distance, source, target)) {
    if (route)
      page.push({ path: route.map((s) => s.node), steps: route.map(simple), label: connectionLabel(route, half) });
    if (!route || page.length === pageSize) {
      yield page;
      page = [];
    }
  }
  if (page.length) yield page;
}

// Search one length at a time. Distance gives the fewest remaining steps,
// so a longer prefix can wait for a later pass without storing it in a queue.
function* routesByLength(links: Map<string, Step[]>, distance: Map<string, number>, source: string, target: string) {
  let limit = distance.get(source)!;
  let work = 0;
  while (limit < distance.size) {
    let nextLimit = Infinity;
    const visited = new Set([source]);
    const path: Path = [];
    const stack = [{ id: source, index: 0 }];
    while (stack.length) {
      if (++work === 2000) {
        work = 0;
        yield null;
      }
      const frame = stack.at(-1)!;
      const step = links.get(frame.id)![frame.index++];
      if (!step) {
        visited.delete(frame.id);
        stack.pop();
        path.pop();
        continue;
      }
      const id = step.node.id;
      if (visited.has(id)) continue;
      const length = path.length + 1;
      const minimum = length + distance.get(id)!;
      if (minimum > limit) {
        nextLimit = Math.min(nextLimit, minimum);
      } else if (id === target) {
        if (length === limit) yield [...path, step];
      } else {
        path.push(step);
        visited.add(id);
        stack.push({ id, index: 0 });
      }
    }
    limit = nextLimit;
  }
}

function connectionLabel(route: Path, half: boolean): Term {
  if (route.length === 1) return simple(route[0]!);
  if (route.some((s) => s.link === "partner" || s.link === "former")) return term("Via partnership", "عبر شراكة");
  if (route.some((s, i) => i > 0 && s.link === "up" && route[i - 1]!.link === "down"))
    return term("Via descendants", "عبر الأبناء");
  return describe(route, half);
}

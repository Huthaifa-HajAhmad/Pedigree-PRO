import { readFileSync } from "node:fs";

export const large = JSON.parse(readFileSync(new URL("../../src/test/fixtures/large-pedigree.json", import.meta.url)));
const person = (i, x, y) => ({ ...large.nodes[0], id: "p" + i, type: i % 2 ? "female" : "male", x, y });
const edge = (type, a, b) => ({ type, id: a.id + "-" + b.id, sourceId: a.id, targetId: b.id });

export function row(n, couples) {
  const nodes = Array.from({ length: n }, (_, i) => person(i, 120 + (couples ? Math.floor(i / 2) * 150 + i % 2 * 96.8 : i * 48), 120));
  const edges = couples ? nodes.filter((_, i) => i % 2 === 0).map((a, i) => edge("couple", a, nodes[i * 2 + 1])) : [];
  return { nodes, edges };
}

// Five generations. Each couple has a male and a female child. Pair individuals
// from different families on the next row, using the same seed on every run.
export function dense(n) {
  let seed = 20261203;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const nodes = [], edges = [];
  const breadth = n / 5;
  let parents = [];
  for (let g = 0; g < 5; g++) {
    const people = Array.from({ length: breadth }, (_, i) => person(nodes.length + i, 160 + i * 100, 120 + g * 120));
    nodes.push(...people);
    for (let i = 0; i < people.length && parents.length; i++) {
      for (const p of parents[Math.floor(i / 2)]) edges.push(edge("parent-child", p, people[i]));
    }
    const order = Array.from({ length: breadth / 2 }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    parents = order.map((family, i) => [people[2 * family], people[2 * order[(i + 1) % order.length] + 1]]);
    for (const [a, b] of parents) edges.push(edge("couple", a, b));
  }
  return { nodes, edges, annotations: [] };
}

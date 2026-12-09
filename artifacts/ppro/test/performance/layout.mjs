import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { dense, large, row } from "./fixtures.mjs";
import { counterPlugin, counters } from "./counters.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const reference = process.argv[2] && JSON.parse(readFileSync(process.argv[2]));
const results = [];
for (const counted of [false, true]) {
  const server = await createServer({ root, configFile: false, logLevel: "error", optimizeDeps: { noDiscovery: true, include: [] },
    resolve: { alias: { "@": root + "src" } }, server: { middlewareMode: true, hmr: false },
    plugins: counted ? [counterPlugin()] : [] });
  try {
    const load = name => server.ssrLoadModule("/src/lib/" + name + ".ts");
    const { resolveAndRecenterChecked, resolveAllCollisionsChecked } = await load("layout-engine");
    const { computeAutoLayout } = await load("auto-layout");
    const { buildAdjacency } = await load("layout-shared");
    const { buildGenerations } = await load("layout-generations");
    const { clearLayoutCache } = await load("layout-cache");
    const arranged = computeAutoLayout(large.nodes, large.edges, false, { enableCache: false });
    const fixtures = { row100: row(100, true), large, regression55: { ...large, nodes: arranged },
      wide256: row(256, false), dense200: dense(200), dense500: dense(500) };
    for (const [name, { nodes, edges }] of Object.entries(fixtures)) {
      const generations = buildGenerations(nodes, edges);
      const adj = buildAdjacency(nodes, edges);
      const checked = result => {
        assert(result.ok, JSON.stringify(result));
        return result.nodes;
      };
      const measure = {
        collision: () => checked(resolveAllCollisionsChecked(nodes, edges, undefined, undefined, undefined, generations)),
        edit: () => checked(resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges))),
        arrange: () => computeAutoLayout(nodes, edges, false),
      };
      for (const [path, run] of Object.entries(measure)) {
        const times = [];
        let output;
        for (let i = 0; i < (counted ? 1 : 6); i++) {
          clearLayoutCache();
          if (counted) globalThis.layoutCounts = counters();
          const start = performance.now();
          output = run();
          if (i) times.push(performance.now() - start);
        }
        assert.equal(output.length, nodes.length);
        const rows = Map.groupBy(output, n => generations.get(n.id));
        let overlaps = 0;
        for (const group of rows.values()) {
          group.sort((a, b) => a.x - b.x);
          for (const [i, b] of group.entries()) {
            assert(Number.isFinite(b.x) && Number.isFinite(b.y));
            if (!i) continue;
            const a = group[i - 1];
            const min = adj.twinsOf.get(a.id).includes(b.id) ? (adj.twinTypeOf.get(a.id) === "m" ? 24.2 : 35.2) : 96.8;
            if (b.x - a.x < min - 0.050001) overlaps++;
          }
        }
        if (!counted) {
          times.sort((a, b) => a - b);
          const xs = output.map(node => node.x);
          const ys = output.map(node => node.y);
          const width = Math.max(...xs) - Math.min(...xs);
          const height = Math.max(...ys) - Math.min(...ys);
          results.push({ name, path, n: nodes.length, e: edges.length, medianMs: +times[2].toFixed(3), times, overlaps, width, height });
        } else {
          const result = results.find(r => r.path === path && r.name === name);
          assert.equal(result.overlaps, overlaps);
          Object.assign(result, globalThis.layoutCounts);
        }
      }
    }
  } finally {
    delete globalThis.layoutCounts;
    await server.close();
  }
}
console.log(JSON.stringify(results, null, 2));
if (reference) for (const result of results.filter(r => r.path !== "arrange")) {
  const before = reference.find(r => r.name === result.name && r.path === result.path);
  assert(result.medianMs <= 1.5 * before.medianMs, result.name + " " + result.path + " exceeds 1.5x baseline");
}

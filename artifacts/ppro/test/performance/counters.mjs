const probes = {
  "layout-collisions.ts": [
    ["for (let sweep = 0; sweep < sweepLimit; sweep++) {", "sweeps"],
  ],
  "layout-row-solver.ts": [["packed.push({ start: left.start, end: right.end,", "merges", true]],
  "layout-subtree.ts": [["const descendants = descendantsMap?", "subtrees", true]],
  "crossing-minimization.ts": [["sweeps++;", "crossSweeps"], ["const initialCrossings = countIncidentCrossings(segments, isDynamic);", "scores", true]],
  "layout-shared.ts": [["const nodeIds = new Set(nodes.map", "graphs", true]],
  "SibshipGroup.tsx": [["const paths: string[] = [];", "familyPaths"]],
  "EdgeLine.tsx": [["if (!src || !tgt) return null;", "coupleGeometry"]],
  "use-pedigree-canvas.ts": [["const SNAP_THRESHOLD = 16;", "dragUpdates"]],
  "connector-geometry-cache.ts": [["  let cached = topology.get(edges);", "adjacencyLookups", true], ["    cached = { ids, adjacency: buildAdjacency(nodes, edges) };", "adjacencyMisses", true]],
  "canvasUtils.ts": [
    ["    row = assignSibshipTracks(intervals);", "rowTracks"],
    ["  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).crossings;", "verticalCrossingQueries", true],
    ["  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).horizontal;", "horizontalCrossingQueries", true],
    ["  const segments: Array<{ left: number; right: number; y: number; edgeId?: string; loop?: boolean }> = [];", "verticalSegmentBuilds", true],
    ["  const segments: Array<{ x: number; top: number; bottom: number; edgeId?: string }> = [];", "horizontalSegmentBuilds", true],
  ],
};

export function counterPlugin() {
  return {
    name: "pedigree-benchmark-counters",
    enforce: "pre",
    transform(source, id) {
      const points = probes[id.split("?")[0].split("/").pop()];
      if (!points) return;
      for (const [marker, key, before] of points) {
        if (source.split(marker).length !== 2) throw new Error("Update benchmark marker: " + marker);
        const count = 'if (globalThis.layoutCounts) globalThis.layoutCounts.' + key + '++;';
        source = source.replace(marker, before ? count + '\n' + marker : marker + '\n' + count);
      }
      return source;
    },
  };
}

export function counters() {
  return Object.fromEntries(Object.values(probes).flat().map(([, key]) => [key, 0]));
}

#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_OUT = path.join(REPO_ROOT, "artifacts", "ppro", "src", "data", "hpo-terms.json");

const HP_URI_PREFIX = "http://purl.obolibrary.org/obo/HP_";
const ROOT_ID = "HP:0000118";
const EXCLUDED_BRANCH = "HP:0025354";
const PINNED_SOURCE = "http://purl.obolibrary.org/obo/hp/releases/2026-12-09/hp.json";
const PINNED_VERSION = "2026-12-09";
const HPO_LICENSE_URL = "https://hpo.jax.org/app/license";
const SELECTION_RULE =
  "Non-obsolete CLASS terms reachable from HP:0000118 (excluding HP:0025354) with minDepth<=3, descendants>=9, or (minDepth<=6 and altIds>=3); verbatim label and up to 2 shortest unique exact synonyms <=26 chars";

const MAX_RAW_BYTES = 150 * 1024;
const MAX_SYNONYMS = 2;
const MAX_SYNONYM_LEN = 26;

function toHpId(uri) {
  if (typeof uri !== "string" || !uri.startsWith(HP_URI_PREFIX)) return null;
  const id = `HP:${uri.slice(HP_URI_PREFIX.length)}`;
  return /^HP:\d{7}$/.test(id) ? id : null;
}

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function indexGraph(graph) {
  const nodesById = new Map();
  for (const node of graph.nodes ?? []) {
    if (node?.type !== "CLASS" || node?.meta?.deprecated) continue;
    const hpId = toHpId(node.id);
    if (!hpId || typeof node.lbl !== "string" || node.lbl.length === 0) continue;
    nodesById.set(hpId, node);
  }

  const children = new Map();
  for (const edge of graph.edges ?? []) {
    if (edge?.pred !== "is_a") continue;
    const sub = toHpId(edge.sub);
    const obj = toHpId(edge.obj);
    if (!sub || !obj || !nodesById.has(sub) || !nodesById.has(obj)) continue;
    let list = children.get(obj);
    if (!list) {
      list = [];
      children.set(obj, list);
    }
    list.push(sub);
  }
  for (const list of children.values()) list.sort(compareAscii);
  return { nodesById, children };
}

function computeMinDepths(children, rootId) {
  const depths = new Map([[rootId, 0]]);
  const queue = [rootId];
  for (let i = 0; i < queue.length; i += 1) {
    const id = queue[i];
    const nextDepth = depths.get(id) + 1;
    for (const childId of children.get(id) ?? []) {
      if (!depths.has(childId)) {
        depths.set(childId, nextDepth);
        queue.push(childId);
      }
    }
  }
  return depths;
}

function collectNonExcluded(children, rootId, excludedBranch) {
  const reachable = new Set();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === excludedBranch || reachable.has(id)) continue;
    reachable.add(id);
    for (const childId of children.get(id) ?? []) {
      stack.push(childId);
    }
  }
  return reachable;
}

function buildDescendantCounts(children, ids) {
  const cache = new Map();
  function collect(id, visiting = new Set()) {
    if (cache.has(id)) return cache.get(id);
    if (visiting.has(id)) return new Set();
    visiting.add(id);
    const desc = new Set();
    for (const childId of children.get(id) ?? []) {
      desc.add(childId);
      for (const nested of collect(childId, visiting)) {
        desc.add(nested);
      }
    }
    visiting.delete(id);
    cache.set(id, desc);
    return desc;
  }
  for (const id of ids) collect(id);
  return cache;
}

function countAltIds(node) {
  let count = 0;
  for (const prop of node?.meta?.basicPropertyValues ?? []) {
    if (typeof prop?.pred === "string" && prop.pred.endsWith("hasAlternativeId")) {
      count += 1;
    }
  }
  return count;
}

function pickExactSynonyms(node) {
  const label = node.lbl;
  const labelLow = label.toLowerCase();
  const seen = new Set([labelLow]);
  const synonyms = [];

  for (const syn of node?.meta?.synonyms ?? []) {
    if (syn?.pred !== "hasExactSynonym" || typeof syn.val !== "string" || !syn.val) continue;
    const val = syn.val;
    const valLow = val.toLowerCase();
    if (seen.has(valLow)) continue;
    if (valLow === `${labelLow}s` || valLow === `${labelLow}es`) continue;
    if (val.length > MAX_SYNONYM_LEN) continue;
    seen.add(valLow);
    synonyms.push(val);
  }

  synonyms.sort((a, b) => a.length - b.length || compareAscii(a, b));
  return synonyms.slice(0, MAX_SYNONYMS);
}

export function buildHpoSubset(hpData) {
  const graph = hpData?.graphs?.[0];
  if (!graph) {
    throw new Error("Invalid hp.json: missing graphs[0]");
  }
  const { nodesById, children } = indexGraph(graph);
  if (!nodesById.has(ROOT_ID)) {
    throw new Error(`Invalid hp.json: missing root term ${ROOT_ID}`);
  }

  const depths = computeMinDepths(children, ROOT_ID);
  const candidates = collectNonExcluded(children, ROOT_ID, EXCLUDED_BRANCH);
  const descMap = buildDescendantCounts(children, depths.keys());

  const selectedIds = [...candidates]
    .filter((id) => {
      if (id === ROOT_ID) return false;
      const depth = depths.get(id);
      if (depth === undefined) return false;
      const descCount = descMap.get(id)?.size ?? 0;
      const altIds = countAltIds(nodesById.get(id));
      return depth <= 3 || descCount >= 9 || (depth <= 6 && altIds >= 3);
    })
    .sort(compareAscii);

  const terms = selectedIds.map((id) => {
    const node = nodesById.get(id);
    return [id, node.lbl, ...pickExactSynonyms(node)];
  });

  return {
    source: PINNED_SOURCE,
    version: PINNED_VERSION,
    license: HPO_LICENSE_URL,
    rule: SELECTION_RULE,
    terms,
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args[0] === "-h" || args[0] === "--help") {
    console.error("Usage: node scripts/build-hpo-subset.mjs <path/to/hp.json> [output.json]");
    process.exit(1);
  }
  const inputPath = path.resolve(args[0]);
  const outputPath = path.resolve(args[1] ?? DEFAULT_OUT);

  const rawInput = fs.readFileSync(inputPath, "utf8");
  const subset = buildHpoSubset(JSON.parse(rawInput));
  const serialized = JSON.stringify(subset);
  const rawBytes = Buffer.byteLength(serialized, "utf8");
  const gzipBytes = zlib.gzipSync(serialized).length;

  if (rawBytes > MAX_RAW_BYTES) {
    throw new Error(`Output exceeds raw byte budget (${rawBytes} > ${MAX_RAW_BYTES})`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${serialized}\n`, "utf8");
  console.log(
    `Wrote ${subset.terms.length} HPO terms to ${path.relative(REPO_ROOT, outputPath)} (${rawBytes} B raw, ${gzipBytes} B gzipped).`,
  );
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  main();
}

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
const GUARANTEED_MAX_DEPTH = 2;
const SELECTION_RULE =
  "HPO v2026-12-09 non-obsolete CLASS terms reachable via is_a from HP:0000118 (excluding HP:0025354): guaranteed broad grouping set (minDepth<=2) plus highest-ranked terms by direct non-NOT distinct disease count in v2026-12-09 phenotype.hpoa (tie-break minDepth asc, HP ID asc) fitting <=150 KB raw / <=50 KB gzipped; verbatim label and up to 2 shortest unique exact synonyms <=26 chars";

const MAX_RAW_BYTES = 150 * 1024;
const MAX_GZIP_BYTES = 50 * 1024;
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

function computeNonExcludedDepths(children, rootId, excludedBranch) {
  const depths = new Map([[rootId, 0]]);
  const queue = [rootId];
  for (let i = 0; i < queue.length; i += 1) {
    const id = queue[i];
    const nextDepth = depths.get(id) + 1;
    for (const childId of children.get(id) ?? []) {
      if (childId === excludedBranch || depths.has(childId)) continue;
      depths.set(childId, nextDepth);
      queue.push(childId);
    }
  }
  return depths;
}

/**
 * Counts distinct non-NOT-qualified diseases annotated directly to each HPO ID
 * in an official `phenotype.hpoa` TSV file.
 */
export function parseDirectDiseaseCounts(hpoaText) {
  if (typeof hpoaText !== "string") {
    throw new Error("Invalid phenotype.hpoa: expected string content");
  }
  const diseasesByTerm = new Map();
  let dbIdx = -1;
  let qualIdx = -1;
  let hpIdx = -1;
  let headerSeen = false;

  let start = 0;
  while (start < hpoaText.length) {
    const end = hpoaText.indexOf("\n", start);
    const rawLine = end === -1 ? hpoaText.slice(start) : hpoaText.slice(start, end);
    start = end === -1 ? hpoaText.length : end + 1;

    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (!line || line.startsWith("#")) continue;

    const cols = line.split("\t");
    if (!headerSeen) {
      dbIdx = cols.indexOf("database_id");
      qualIdx = cols.indexOf("qualifier");
      hpIdx = cols.indexOf("hpo_id");
      if (dbIdx === -1 || qualIdx === -1 || hpIdx === -1) {
        throw new Error("Invalid phenotype.hpoa: missing required header columns (database_id, qualifier, hpo_id)");
      }
      headerSeen = true;
      continue;
    }

    const dbId = cols[dbIdx];
    const qualifier = cols[qualIdx] ?? "";
    const hpId = cols[hpIdx];
    if (!dbId || !hpId || !/^HP:\d{7}$/.test(hpId)) continue;
    if (qualifier && qualifier.split(/[|;,\s]+/).includes("NOT")) continue;

    let set = diseasesByTerm.get(hpId);
    if (!set) {
      set = new Set();
      diseasesByTerm.set(hpId, set);
    }
    set.add(dbId);
  }

  if (!headerSeen) {
    throw new Error("Invalid phenotype.hpoa: missing TSV header row");
  }

  const counts = new Map();
  for (const [hpId, set] of diseasesByTerm) {
    counts.set(hpId, set.size);
  }
  return counts;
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

/**
 * Builds the deterministic clinical HPO subset JSON object using `hp.json` for
 * hierarchy/verbatim text and `phenotype.hpoa` direct disease counts for ranking.
 */
export function buildHpoSubset(hpData, hpoaText, options = {}) {
  const maxRawBytes = options.maxRawBytes ?? MAX_RAW_BYTES;
  const maxGzipBytes = options.maxGzipBytes ?? MAX_GZIP_BYTES;

  const graph = hpData?.graphs?.[0];
  if (!graph) {
    throw new Error("Invalid hp.json: missing graphs[0]");
  }
  const { nodesById, children } = indexGraph(graph);
  if (!nodesById.has(ROOT_ID)) {
    throw new Error(`Invalid hp.json: missing root term ${ROOT_ID}`);
  }

  const depths = computeNonExcludedDepths(children, ROOT_ID, EXCLUDED_BRANCH);
  const diseaseCounts = parseDirectDiseaseCounts(hpoaText);

  const tupleById = new Map();
  const guaranteedIds = [];
  const rankedCandidates = [];

  for (const [id, depth] of depths) {
    if (id === ROOT_ID) continue;
    const node = nodesById.get(id);
    tupleById.set(id, [id, node.lbl, ...pickExactSynonyms(node)]);
    if (depth <= GUARANTEED_MAX_DEPTH) {
      guaranteedIds.push(id);
    } else {
      rankedCandidates.push({
        id,
        depth,
        diseaseCount: diseaseCounts.get(id) ?? 0,
      });
    }
  }

  rankedCandidates.sort((a, b) => b.diseaseCount - a.diseaseCount || a.depth - b.depth || compareAscii(a.id, b.id));

  function buildForCount(extraCount) {
    const selectedIds = [...guaranteedIds];
    for (let i = 0; i < extraCount; i += 1) {
      selectedIds.push(rankedCandidates[i].id);
    }
    selectedIds.sort(compareAscii);

    const subset = {
      source: PINNED_SOURCE,
      version: PINNED_VERSION,
      license: HPO_LICENSE_URL,
      rule: SELECTION_RULE,
      terms: selectedIds.map((id) => tupleById.get(id)),
    };
    const serialized = `${JSON.stringify(subset)}\n`;
    return {
      subset,
      serialized,
      rawBytes: Buffer.byteLength(serialized, "utf8"),
    };
  }

  let lo = 0;
  let hi = rankedCandidates.length;
  let bestCount = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const { rawBytes } = buildForCount(mid);
    if (rawBytes <= maxRawBytes) {
      bestCount = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (bestCount < 0) {
    const minBytes = buildForCount(0).rawBytes;
    throw new Error(`Guaranteed subset exceeds raw byte budget (${minBytes} > ${maxRawBytes})`);
  }

  let result = buildForCount(bestCount);
  while (bestCount >= 0 && zlib.gzipSync(result.serialized).length > maxGzipBytes) {
    bestCount -= 1;
    if (bestCount < 0) {
      throw new Error(`Guaranteed subset exceeds gzip byte budget (> ${maxGzipBytes})`);
    }
    result = buildForCount(bestCount);
  }

  return result.subset;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2 || args[0] === "-h" || args[0] === "--help") {
    console.error("Usage: node scripts/build-hpo-subset.mjs <path/to/hp.json> <path/to/phenotype.hpoa> [output.json]");
    process.exit(1);
  }
  const hpPath = path.resolve(args[0]);
  const hpoaPath = path.resolve(args[1]);
  const outputPath = path.resolve(args[2] ?? DEFAULT_OUT);

  const rawHp = fs.readFileSync(hpPath, "utf8");
  const rawHpoa = fs.readFileSync(hpoaPath, "utf8");
  const subset = buildHpoSubset(JSON.parse(rawHp), rawHpoa);
  const serialized = `${JSON.stringify(subset)}\n`;
  const rawBytes = Buffer.byteLength(serialized, "utf8");
  const gzipBytes = zlib.gzipSync(serialized).length;

  if (rawBytes > MAX_RAW_BYTES) {
    throw new Error(`Output exceeds raw byte budget (${rawBytes} > ${MAX_RAW_BYTES})`);
  }
  if (gzipBytes > MAX_GZIP_BYTES) {
    throw new Error(`Output exceeds gzip byte budget (${gzipBytes} > ${MAX_GZIP_BYTES})`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, serialized, "utf8");
  console.log(
    `Wrote ${subset.terms.length} HPO terms to ${path.relative(REPO_ROOT, outputPath)} (${rawBytes} B raw, ${gzipBytes} B gzipped).`,
  );
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  main();
}

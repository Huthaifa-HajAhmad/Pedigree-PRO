export interface HpoSearchResult {
  hpoId: string;
  text: string;
  matchedSynonym?: string;
}

export interface HpoDatasetMetadata {
  version: string;
  license: string;
  source: string;
  termCount: number;
}

interface RawHpoDataset {
  source: string;
  version: string;
  license: string;
  terms: string[][];
}

interface IndexedHpoEntry {
  hpoId: string;
  idLower: string;
  label: string;
  labelLower: string;
  synonyms: string[];
  synonymsLower: string[];
}

interface RankedMatch {
  rank: number;
  entry: IndexedHpoEntry;
  matchedSynonym?: string;
}

const DEFAULT_LIMIT = 8;

let indexedEntries: IndexedHpoEntry[] | null = null;
let cachedMeta: HpoDatasetMetadata | null = null;
let loadPromise: Promise<HpoDatasetMetadata> | null = null;

function buildIndex(raw: RawHpoDataset): void {
  const entries: IndexedHpoEntry[] = [];
  for (const tuple of raw.terms) {
    const hpoId = tuple[0];
    const label = tuple[1];
    if (!hpoId || !label) continue;
    const synonyms = tuple.slice(2).filter((s) => s.length > 0);
    entries.push({
      hpoId,
      idLower: hpoId.toLowerCase(),
      label,
      labelLower: label.toLowerCase(),
      synonyms,
      synonymsLower: synonyms.map((s) => s.toLowerCase()),
    });
  }
  indexedEntries = entries;
  cachedMeta = {
    source: raw.source,
    version: raw.version,
    license: raw.license,
    termCount: entries.length,
  };
}

/**
 * Dynamically imports the bundled offline HPO subset and builds the search
 * index once. Safe to call repeatedly; makes zero network requests.
 */
export async function loadHpoTerms(): Promise<HpoDatasetMetadata> {
  if (cachedMeta) return cachedMeta;
  if (!loadPromise) {
    loadPromise = import("../data/hpo-terms.json").then((mod) => {
      const data = (mod.default ?? mod) as RawHpoDataset;
      buildIndex(data);
      return cachedMeta!;
    });
  }
  return loadPromise;
}

/** Returns dataset version and license metadata once loaded, or null before load. */
export function getHpoMetadata(): HpoDatasetMetadata | null {
  return cachedMeta;
}

function matchEntry(entry: IndexedHpoEntry, queryLower: string, tokens: string[]): RankedMatch | null {
  if (entry.idLower === queryLower) {
    return { rank: 0, entry };
  }
  if (entry.labelLower.startsWith(queryLower)) {
    return { rank: 1, entry };
  }
  const synPrefixIdx = entry.synonymsLower.findIndex((s) => s.startsWith(queryLower));
  if (synPrefixIdx !== -1) {
    return { rank: 2, entry, matchedSynonym: entry.synonyms[synPrefixIdx] };
  }
  if (tokens.every((tok) => entry.labelLower.includes(tok))) {
    return { rank: 3, entry };
  }
  const synSubIdx = entry.synonymsLower.findIndex((s) => tokens.every((tok) => s.includes(tok)));
  if (synSubIdx !== -1) {
    return { rank: 3, entry, matchedSynonym: entry.synonyms[synSubIdx] };
  }
  if (queryLower.startsWith("hp:") && entry.idLower.startsWith(queryLower)) {
    return { rank: 4, entry };
  }
  return null;
}

function compareMatches(a: RankedMatch, b: RankedMatch): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const lenDiff = a.entry.label.length - b.entry.label.length;
  if (lenDiff !== 0) return lenDiff;
  return a.entry.label < b.entry.label ? -1 : a.entry.label > b.entry.label ? 1 : 0;
}

/**
 * Searches the loaded offline HPO subset for prefix, multi-token substring,
 * synonym, or exact HP ID matches. Never logs queries or selected terms.
 */
export function searchHpoTerms(query: string, limit = DEFAULT_LIMIT): HpoSearchResult[] {
  if (!indexedEntries || limit <= 0) return [];
  const queryLower = query.trim().toLowerCase();
  if (!queryLower) return [];
  const tokens = queryLower.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const matches: RankedMatch[] = [];
  for (const entry of indexedEntries) {
    const hit = matchEntry(entry, queryLower, tokens);
    if (hit) matches.push(hit);
  }
  matches.sort(compareMatches);

  return matches.slice(0, limit).map((m) => ({
    hpoId: m.entry.hpoId,
    text: m.entry.label,
    ...(m.matchedSynonym ? { matchedSynonym: m.matchedSynonym } : {}),
  }));
}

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
let idIndex: Map<string, IndexedHpoEntry> | null = null;
let cachedMeta: HpoDatasetMetadata | null = null;
let loadPromise: Promise<HpoDatasetMetadata> | null = null;

function buildIndex(raw: RawHpoDataset): void {
  const entries: IndexedHpoEntry[] = [];
  const byId = new Map<string, IndexedHpoEntry>();
  for (const tuple of raw.terms) {
    const hpoId = tuple[0];
    const label = tuple[1];
    if (!hpoId || !label) continue;
    const synonyms = tuple.slice(2).filter((s) => s.length > 0);
    const entry: IndexedHpoEntry = {
      hpoId,
      idLower: hpoId.toLowerCase(),
      label,
      labelLower: label.toLowerCase(),
      synonyms,
      synonymsLower: synonyms.map((s) => s.toLowerCase()),
    };
    entries.push(entry);
    byId.set(entry.idLower, entry);
  }
  indexedEntries = entries;
  idIndex = byId;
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

function containsAllTokens(haystack: string, tokens: string[]): boolean {
  for (let i = 0; i < tokens.length; i += 1) {
    if (!haystack.includes(tokens[i]!)) return false;
  }
  return true;
}

function matchEntry(
  entry: IndexedHpoEntry,
  queryLower: string,
  tokens: string[],
  isHpQuery: boolean,
): RankedMatch | null {
  if (entry.labelLower.startsWith(queryLower)) {
    return { rank: 1, entry };
  }
  const synsLower = entry.synonymsLower;
  for (let i = 0; i < synsLower.length; i += 1) {
    if (synsLower[i]!.startsWith(queryLower)) {
      return { rank: 2, entry, matchedSynonym: entry.synonyms[i] };
    }
  }
  if (containsAllTokens(entry.labelLower, tokens)) {
    return { rank: 3, entry };
  }
  for (let i = 0; i < synsLower.length; i += 1) {
    if (containsAllTokens(synsLower[i]!, tokens)) {
      return { rank: 3, entry, matchedSynonym: entry.synonyms[i] };
    }
  }
  if (isHpQuery && entry.idLower.startsWith(queryLower)) {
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

  const exactById = idIndex?.get(queryLower);
  if (exactById) {
    return [{ hpoId: exactById.hpoId, text: exactById.label }];
  }

  const tokens = queryLower.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const isHpQuery = queryLower.startsWith("hp:");
  const matches: RankedMatch[] = [];
  for (let i = 0; i < indexedEntries.length; i += 1) {
    const hit = matchEntry(indexedEntries[i]!, queryLower, tokens, isHpQuery);
    if (hit) matches.push(hit);
  }
  matches.sort(compareMatches);

  return matches.slice(0, limit).map((m) => ({
    hpoId: m.entry.hpoId,
    text: m.entry.label,
    ...(m.matchedSynonym ? { matchedSynonym: m.matchedSynonym } : {}),
  }));
}

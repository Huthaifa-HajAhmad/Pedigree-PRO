import type { LegendCategories, LegendEntry } from "./types";

const SHAPE_KEYS = ["male", "female", "unknown", "pregnancy", "sab", "stillbirth"];
const STATUS_KEYS = ["affected", "carrier", "deceased", "proband"];
const RELATION_KEYS = ["couple", "consanguinity"];

/** Sorts legend entries into the publication legend's four columns. Shading entries are the ones whose key starts with "shading-". */
export function groupLegendEntries(entries: LegendEntry[]): LegendCategories {
  return {
    shapes: entries.filter((e) => SHAPE_KEYS.includes(e.key)),
    status: entries.filter((e) => STATUS_KEYS.includes(e.key)),
    shading: entries.filter((e) => e.key.startsWith("shading-")),
    relations: entries.filter((e) => RELATION_KEYS.includes(e.key)),
  };
}

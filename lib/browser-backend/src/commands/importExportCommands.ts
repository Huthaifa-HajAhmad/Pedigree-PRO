import { computeHash } from "@workspace/crypto";
import { z } from "zod";
import { exec, query, queryOne, wipeBrowserDatabase, withTransaction } from "../db";
import { get_pedigree, create_pedigree } from "./pedigreeCommands";
import type { LegacyImportSummary, PproVersionEntry, PproExport, Pedigree } from "./types";

export const PedigreeFeatureSchema = z.object({
  id: z.string().max(200),
  text: z.string().max(500),
  hpoId: z.string().max(64).optional(),
  onsetAge: z.string().max(64).optional(),
});

export const NodeInterviewMetaSchema = z.object({
  statusUnknown: z.boolean().optional(),
  statusAsked: z.boolean().optional(),
  sexUnknown: z.boolean().optional(),
  ageUnknown: z.boolean().optional(),
  featuresUnknown: z.boolean().optional(),
  sibsAsked: z.enum(["none", "unknown", "done"]).optional(),
  childrenAsked: z.enum(["none", "unknown", "done"]).optional(),
  parentsUnknown: z.boolean().optional(),
});

export const FamilyFeatureChipSchema = z.object({
  text: z.string().max(500),
  hpoId: z.string().max(64).optional(),
});

export const CanvasNodeSchema = z
  .object({
    id: z.string().min(1),
    type: z.string(),
    label: z.string(),
    age: z.string(),
    x: z.number().finite(),
    y: z.number().finite(),
    affected: z.boolean(),
    carrier: z.boolean(),
    deceased: z.boolean(),
    proband: z.boolean(),
    features: z.array(PedigreeFeatureSchema).max(200).optional(),
    isPlaceholder: z.boolean().optional(),
    interview: NodeInterviewMetaSchema.optional(),
  })
  .passthrough();

export const CanvasEdgeSchema = z
  .object({
    id: z.string().min(1),
    type: z.string(),
    sourceId: z.string().min(1),
    targetId: z.string().min(1),
    twinGroup: z.string().optional(),
    twinType: z.string().optional(),
    inverted: z.boolean().optional(),
  })
  .passthrough();

export const CanvasAnnotationSchema = z
  .object({
    id: z.string().min(1),
    nodeId: z.string().min(1),
    text: z.string(),
    color: z.string(),
    fontSize: z.number().finite(),
    position: z.string(),
  })
  .passthrough();

export const CanvasDataSchema = z.object({
  nodes: z.array(CanvasNodeSchema).max(10_000),
  edges: z.array(CanvasEdgeSchema).max(10_000),
  annotations: z.array(CanvasAnnotationSchema),
  settings: z
    .object({
      themeId: z.string().optional(),
      config: z.record(z.unknown()).optional(),
    })
    .optional(),
  familyFeatureChips: z.array(FamilyFeatureChipSchema).max(500).optional(),
});

export const PproExportEnvelopeSchema = z
  .object({
    format_version: z.literal("1.0"),
    export_type: z.literal("pedigree"),
    pedigree: z
      .object({
        title: z.unknown().optional(),
        canvas_data: z.unknown().nullish(),
        canvas_hash: z.unknown().optional(),
        notes: z.unknown().optional(),
        node_annotations: z.array(z.unknown()).nullish(),
        phenotypes: z.array(z.unknown()).nullish(),
        version_history: z.array(z.unknown()).max(100).nullish(),
      })
      .passthrough(),
    provenance: z.record(z.unknown()).nullish(),
  })
  .passthrough();

/** Deterministic JSON serialisation with recursively sorted object keys. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

/**
 * Every hash a `canvas_hash` field may legitimately carry for this canvas.
 *
 * Pedigree PRO signs `computeHash(JSON.stringify(canvas))` at save time, so the
 * recorded hash depends on the key order produced by the saving runtime. The
 * canonical (sorted-key) form is accepted as well so a re-serialised export still
 * validates. A claimant hash that matches neither proves the payload and hash
 * disagree, which is how tampering is detected.
 */
export function canvasHashCandidates(canvas: unknown): string[] {
  const candidates = new Set<string>();
  candidates.add(computeHash(canonicalJson(canvas)));
  try {
    candidates.add(computeHash(JSON.stringify(canvas)));
  } catch {
    // Cyclic structures cannot be round-tripped; canonical form still applies.
  }
  return [...candidates];
}

export function buildPproExport(args: { pedigree_id: number; exporter_key: string }): PproExport {
  const ped = get_pedigree({ id: args.pedigree_id });

  const canvas_data = ped.canvas_data ? JSON.parse(ped.canvas_data) : null;

  const versions = query<PproVersionEntry>(
    "SELECT version_number, label, canvas_data, canvas_hash, saver_key, saver_signature, created_at FROM pedigree_versions WHERE pedigree_id = ? ORDER BY version_number ASC",
    [args.pedigree_id],
  );

  const nodeAnnotations = query<Record<string, unknown>>(
    "SELECT node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes, affected_status, carrier_status FROM pedigree_node_annotations WHERE pedigree_id = ?",
    [args.pedigree_id],
  );

  const phenotypes = query<Record<string, unknown>>(
    "SELECT condition_name, omim_id, hpo_terms, inheritance_mode, notes FROM pedigree_phenotypes WHERE pedigree_id = ?",
    [args.pedigree_id],
  );

  return {
    format_version: "1.0",
    export_type: "pedigree",
    pedigree: {
      title: ped.title,
      canvas_data,
      canvas_hash: ped.canvas_hash,
      notes: ped.notes,
      node_annotations: nodeAnnotations,
      phenotypes,
      version_history: versions,
    },
    provenance: {
      creator_key: ped.creator_key ?? "",
      creator_signature: ped.creator_signature ?? null,
      exported_at: new Date().toISOString(),
      exported_by_key: args.exporter_key,
      export_signature: null,
    },
  };
}

export function export_pedigree_ppro(args: { pedigree_id: number; exporter_key: string }): string {
  return JSON.stringify(buildPproExport(args), null, 2);
}

/**
 * Every `CanvasConfig` field the canvas can persist, with the type it must have.
 *
 * Import used to whitelist eleven of them, silently discarding the rest (twin
 * spacing, genotype styling, grid style, sibship drop height, …). A round-trip
 * through "Export → Import" therefore came back with a different layout.
 */
const CANVAS_CONFIG_FIELDS: Record<string, "number" | "string" | "boolean"> = {
  nodeSize: "number",
  nodeGap: "number",
  genGrid: "number",
  edgeWidthNormal: "number",
  edgeWidthSelected: "number",
  edgeDropOffset: "number",
  carrierDotRadius: "number",
  annFontSize: "number",
  annDefaultPos: "string",
  edgeColor: "string",
  nodeStrokeColor: "string",
  annFontFamily: "string",
  annBold: "boolean",
  annUppercase: "boolean",
  gridOpacity: "number",
  genotypeMutantColor: "string",
  genotypeWildtypeColor: "string",
  genotypeSeparatorColor: "string",
  showGenotypes: "boolean",
  genotypeFontSize: "number",
  genotypeOffset: "number",
  toolbarHeight: "number",
  gridStyle: "string",
  autoLabelFontSize: "number",
  autoLabelColor: "string",
  devMode: "boolean",
  autoFitLayout: "boolean",
  showAge: "boolean",
  ageFontSize: "number",
  showRelationshipLabels: "boolean",
  sibshipDropHeight: "number",
  twinGapMono: "number",
  twinGapDizygotic: "number",
  coupleSpacing: "number",
  hSpacing: "number",
  crossingMinimizationSweeps: "number",
  edgeArcRadius: "number",
  showEdgeBridges: "boolean",
};

/**
 * Copies only fields whose value already has the declared type.
 *
 * Imports are untrusted input, so a value of the wrong type is dropped rather
 * than coerced: `nodeGap: "wide"` must not become `NaN` halfway through layout.
 */
function pickTyped(
  source: unknown,
  fields: Record<string, "number" | "string" | "boolean">,
): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  if (!source || typeof source !== "object") return out;
  const record = source as Record<string, unknown>;
  for (const [key, kind] of Object.entries(fields)) {
    const value = record[key];
    if (kind === "number" && typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (kind === "string" && typeof value === "string") out[key] = value;
    else if (kind === "boolean" && typeof value === "boolean") out[key] = value;
  }
  return out;
}

const NODE_TEXT_FIELDS = [
  "id",
  "type",
  "label",
  "age",
  "dob",
  "condition",
  "notes",
  "insideText",
  "color",
  "color2",
  "colorQ1",
  "colorQ2",
  "colorQ3",
  "colorQ4",
  "genotype",
  "shading",
  "genotype2",
] as const;
const NODE_BOOLEAN_FIELDS = [
  "affected",
  "carrier",
  "deceased",
  "proband",
  "adopted",
  "pinned",
  "stillbirth",
  "isPlaceholder",
] as const;
const NODE_NUMBER_FIELDS = ["affectedLevel", "x", "y"] as const;
/**
 * Fields every node must carry for the renderer and layout engine to work.
 * Only injected when the payload omits them, which a canvas written by this app
 * never does — so a normal export round-trips byte-for-byte.
 */
const NODE_REQUIRED_DEFAULTS: Record<string, string | number | boolean> = {
  type: "unknown",
  label: "",
  age: "",
  x: 0,
  y: 0,
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
};

/** Coerces a scalar to text, dropping objects/arrays that would stringify to junk. */
function asText(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return undefined;
}

/**
 * Optional text field: `null` and absent both stay `null`.
 *
 * `String(null)` is the string `"null"`, which used to turn an explicitly empty
 * `canvas_hash` or `notes` in an export into that literal value on import.
 */
function optionalText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return String(value);
}

const INTERVIEW_BOOL_KEYS = [
  "statusUnknown",
  "statusAsked",
  "sexUnknown",
  "ageUnknown",
  "featuresUnknown",
  "parentsUnknown",
] as const;
const INTERVIEW_ASKED_KEYS = ["sibsAsked", "childrenAsked"] as const;
const INTERVIEW_ASKED_VALUES = new Set(["none", "unknown", "done"]);

function sanitizeNodeFeatures(raw: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Array<Record<string, unknown>> = [];
  for (const entry of raw.slice(0, 200)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const id = asText(item.id);
    const text = asText(item.text);
    if (id === undefined || text === undefined) continue;
    const feature: Record<string, unknown> = { id: id.slice(0, 200), text: text.slice(0, 500) };
    const hpoId = asText(item.hpoId);
    if (hpoId !== undefined) feature.hpoId = hpoId.slice(0, 64);
    const onsetAge = asText(item.onsetAge);
    if (onsetAge !== undefined) feature.onsetAge = onsetAge.slice(0, 64);
    out.push(feature);
  }
  return out;
}

function sanitizeNodeInterview(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of INTERVIEW_BOOL_KEYS) {
    if (typeof rec[key] === "boolean") out[key] = rec[key];
  }
  for (const key of INTERVIEW_ASKED_KEYS) {
    const val = rec[key];
    if (typeof val === "string" && INTERVIEW_ASKED_VALUES.has(val)) out[key] = val;
  }
  return out;
}

function sanitizeFamilyFeatureChips(raw: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Array<Record<string, unknown>> = [];
  for (const entry of raw.slice(0, 500)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const text = asText(item.text);
    if (text === undefined) continue;
    const chip: Record<string, unknown> = { text: text.slice(0, 500) };
    const hpoId = asText(item.hpoId);
    if (hpoId !== undefined) chip.hpoId = hpoId.slice(0, 64);
    out.push(chip);
  }
  return out;
}

/**
 * Copies a node keeping only recognised fields, preserving key order and the
 * presence of optional fields.
 *
 * A node without a usable id is dropped: nothing can reference it, and keeping a
 * placeholder node used to inject phantom people into the imported pedigree.
 */
function sanitizeNode(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  if (!id) return null;

  const out: Record<string, unknown> = { id };
  for (const key of NODE_TEXT_FIELDS) {
    if (key === "id") continue;
    const text = asText(raw[key]);
    if (text !== undefined) out[key] = text;
  }
  for (const key of NODE_BOOLEAN_FIELDS) {
    if (typeof raw[key] === "boolean") out[key] = raw[key];
  }
  for (const key of NODE_NUMBER_FIELDS) {
    const value = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== null && Number.isFinite(value)) out[key] = value;
  }
  if (Array.isArray(raw.additionalGenotypes)) {
    out.additionalGenotypes = (raw.additionalGenotypes as unknown[])
      .map(asText)
      .filter((value: string | undefined): value is string => value !== undefined)
      .slice(0, 64);
  }
  const features = sanitizeNodeFeatures(raw.features);
  if (features !== undefined) out.features = features;
  const interview = sanitizeNodeInterview(raw.interview);
  if (interview !== undefined) out.interview = interview;
  for (const [key, fallback] of Object.entries(NODE_REQUIRED_DEFAULTS)) {
    if (out[key] === undefined) out[key] = fallback;
  }
  return out;
}

function sanitizeEdge(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  const sourceId = asText(raw.sourceId);
  const targetId = asText(raw.targetId);
  if (!id || !sourceId || !targetId) return null;

  const out: Record<string, unknown> = {
    id,
    type: asText(raw.type) ?? "couple",
    sourceId,
    targetId,
  };
  const twinGroup = asText(raw.twinGroup);
  if (twinGroup !== undefined) out.twinGroup = twinGroup;
  const twinType = asText(raw.twinType);
  if (twinType !== undefined) out.twinType = twinType;
  if (typeof raw.inverted === "boolean") out.inverted = raw.inverted;
  return out;
}

function sanitizeAnnotation(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  const nodeId = asText(raw.nodeId);
  if (!id || !nodeId) return null;

  const out: Record<string, unknown> = {
    id,
    nodeId,
    text: asText(raw.text) ?? "",
    color: asText(raw.color) ?? "",
    fontSize: Number.isFinite(Number(raw.fontSize)) ? Number(raw.fontSize) : 12,
    position: asText(raw.position) ?? "below",
  };
  for (const key of ["offsetX", "offsetY", "x", "y"] as const) {
    const value = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== null && Number.isFinite(value)) out[key] = value;
  }
  for (const key of ["hidden", "bold", "italic", "uppercase"] as const) {
    if (typeof raw[key] === "boolean") out[key] = raw[key];
  }
  return out;
}

function sanitizeSettings(raw: any): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, unknown> = {};
  if (typeof raw.themeId === "string") out.themeId = raw.themeId;
  if (raw.config && typeof raw.config === "object") {
    out.config = pickTyped(raw.config, CANVAS_CONFIG_FIELDS);
  }
  return out;
}

export function sanitizeCanvasData(canvas: any): any {
  if (!canvas || typeof canvas !== "object") {
    return { nodes: [], edges: [], annotations: [] };
  }
  const nodes = Array.isArray(canvas.nodes) ? canvas.nodes.map(sanitizeNode).filter(Boolean) : [];
  const edges = Array.isArray(canvas.edges) ? canvas.edges.map(sanitizeEdge).filter(Boolean) : [];
  const annotations = Array.isArray(canvas.annotations)
    ? canvas.annotations.map(sanitizeAnnotation).filter(Boolean)
    : [];

  const out: Record<string, unknown> = { nodes, edges, annotations, settings: sanitizeSettings(canvas.settings) };
  const familyFeatureChips = sanitizeFamilyFeatureChips(canvas.familyFeatureChips);
  if (familyFeatureChips !== undefined) out.familyFeatureChips = familyFeatureChips;
  return out;
}

export function validatePproExport(raw: unknown): PproExport {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid import data: not an object");
  }
  const data = raw as any;

  if (typeof data.format_version !== "string" || data.format_version !== "1.0") {
    throw new Error(`Unsupported format version: ${data.format_version}`);
  }
  if (data.export_type !== "pedigree") {
    throw new Error(`Invalid export type: ${data.export_type}`);
  }
  if (!data.pedigree || typeof data.pedigree !== "object") {
    throw new Error("Invalid import data: missing pedigree details");
  }

  const envelopeResult = PproExportEnvelopeSchema.safeParse(raw);
  if (!envelopeResult.success) {
    throw new Error(
      `Invalid .ppro envelope: ${envelopeResult.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ")}`,
    );
  }

  const ped = envelopeResult.data.pedigree as any;

  const rawSanitizedCanvas = sanitizeCanvasData(ped.canvas_data);
  if (rawSanitizedCanvas.nodes.length > 10000 || rawSanitizedCanvas.edges.length > 10000) {
    throw new Error("Import rejected: node or edge count exceeds limit (10,000)");
  }
  const canvasData = CanvasDataSchema.parse(rawSanitizedCanvas);

  const nodeAnnotations = Array.isArray(ped.node_annotations)
    ? (ped.node_annotations
        .map((ann: any) => {
          if (!ann || typeof ann !== "object") return null;
          return {
            node_id: String(ann.node_id ?? ""),
            hpo_terms: optionalText(ann.hpo_terms),
            omim_ids: optionalText(ann.omim_ids),
            variant_hgvs: optionalText(ann.variant_hgvs),
            test_results: optionalText(ann.test_results),
            clinical_notes: optionalText(ann.clinical_notes),
            affected_status: String(ann.affected_status ?? "unknown"),
            carrier_status: String(ann.carrier_status ?? "unknown"),
          };
        })
        .filter(Boolean) as any[])
    : [];

  const phenotypes = Array.isArray(ped.phenotypes)
    ? (ped.phenotypes
        .map((ph: any) => {
          if (!ph || typeof ph !== "object") return null;
          return {
            condition_name: String(ph.condition_name ?? ""),
            omim_id: optionalText(ph.omim_id),
            hpo_terms: optionalText(ph.hpo_terms),
            inheritance_mode: optionalText(ph.inheritance_mode),
            notes: optionalText(ph.notes),
          };
        })
        .filter(Boolean) as any[])
    : [];

  const versionHistory = Array.isArray(ped.version_history)
    ? (ped.version_history
        .map((v: any) => {
          if (!v || typeof v !== "object") return null;
          let sanitizedVerCanvas = "";
          try {
            if (v.canvas_data) {
              const parsedVer = JSON.parse(v.canvas_data);
              const sanitized = sanitizeCanvasData(parsedVer);
              if (sanitized.nodes.length > 10000) {
                throw new Error("Import rejected: version node count exceeds limit");
              }
              sanitizedVerCanvas = JSON.stringify(sanitized);
            }
          } catch (e) {
            throw new Error(`Invalid version history canvas data: ${e instanceof Error ? e.message : String(e)}`);
          }

          return {
            version_number: Number(v.version_number ?? 1),
            label: optionalText(v.label),
            canvas_data: sanitizedVerCanvas,
            canvas_hash: optionalText(v.canvas_hash),
            saver_key: optionalText(v.saver_key),
            saver_signature: optionalText(v.saver_signature),
            created_at: String(v.created_at ?? new Date().toISOString()),
          };
        })
        .filter(Boolean) as any[])
    : [];

  if (versionHistory.length > 100) {
    throw new Error("Import rejected: version history count exceeds limit (100)");
  }

  const prov = data.provenance || {};
  const provenance = {
    creator_key: String(prov.creator_key ?? ""),
    creator_signature: optionalText(prov.creator_signature),
    exported_at: String(prov.exported_at ?? new Date().toISOString()),
    exported_by_key: String(prov.exported_by_key ?? ""),
    export_signature: optionalText(prov.export_signature),
  };

  return {
    format_version: String(data.format_version),
    export_type: String(data.export_type),
    pedigree: {
      title: String(ped.title ?? ""),
      canvas_data: canvasData,
      canvas_hash: optionalText(ped.canvas_hash),
      notes: optionalText(ped.notes),
      node_annotations: nodeAnnotations,
      phenotypes,
      version_history: versionHistory,
    },
    provenance,
  };
}

export async function import_pedigree_native(args: { path: string; importer_key?: string }): Promise<Pedigree> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(args.path);
  } catch {
    throw new Error("Invalid .ppro import data: not valid JSON");
  }

  // Capture the payload exactly as the exporter serialised it. Hashes cover this
  // form, not the sanitised form we store, so integrity must be checked first.
  const rawCanvas = (parsedJson as { pedigree?: { canvas_data?: unknown } } | null)?.pedigree?.canvas_data;

  const data = validatePproExport(parsedJson);
  const ped = data.pedigree!;

  // When sanitisation only filtered/typed the payload without changing any value,
  // the original serialisation can be stored verbatim. That keeps `canvas_hash`
  // and the creator signature covering the exact bytes on disk. A payload that
  // was normalised instead (unknown fields, wrong types) is stored sanitised and
  // loses the signature, because that signature no longer covers what we keep.
  const payloadIsUnchanged =
    rawCanvas !== undefined && rawCanvas !== null && canonicalJson(rawCanvas) === canonicalJson(ped.canvas_data);
  const canvasStr = ped.canvas_data ? JSON.stringify(payloadIsUnchanged ? rawCanvas : ped.canvas_data) : null;

  /** Hash the creator signature covers, once proven to describe the payload. */
  let provenanceHash: string | null = null;

  if (canvasStr && rawCanvas !== undefined && rawCanvas !== null) {
    const candidates = canvasHashCandidates(rawCanvas);
    const claimed = ped.canvas_hash;
    const signature = data.provenance?.creator_signature;
    const creatorKey = data.provenance?.creator_key;

    if (claimed && signature && creatorKey) {
      // A signature makes the recorded hash authoritative, so it must be proven
      // to describe the payload before it is trusted. This is what detects a
      // canvas swapped underneath a valid signature.
      if (!candidates.includes(claimed)) {
        throw new Error("Export integrity check failed: the pedigree canvas does not match its recorded hash");
      }
      const { verifySignature } = await import("@workspace/crypto");
      const valid = await verifySignature(claimed, signature, creatorKey);
      if (!valid) {
        throw new Error("Export signature verification failed: the .ppro file may have been tampered with");
      }
      provenanceHash = claimed;
    } else {
      // No signature to verify: keep the recorded hash when present (provenance
      // display, duplicate detection), otherwise derive the canonical one.
      provenanceHash = claimed ?? candidates[0]!;
    }

    const existing = queryOne<{ id: number }>(
      `SELECT id FROM pedigrees WHERE canvas_hash IN (${candidates.map(() => "?").join(", ")}) LIMIT 1`,
      candidates,
    );
    if (existing) {
      return get_pedigree({ id: existing.id });
    }
  }

  // The stored canvas is the sanitised one, which may not be byte-identical to
  // the signed payload. Keeping the creator signature then would advertise
  // provenance that no longer covers the stored bytes, so it is only carried
  // over when the sanitised serialisation still hashes to the same value.
  const sanitizedHash = canvasStr ? computeHash(canvasStr) : null;
  const signatureStillValid =
    !!data.provenance?.creator_signature && !!sanitizedHash && sanitizedHash === provenanceHash;

  return withTransaction(() => {
    const created = create_pedigree({
      title: ped.title,
      patient_id: null,
      canvas_data: canvasStr,
      notes: ped.notes ?? null,
      // A signature only checks out against the key that made it, so both stay together.
      creator_key: signatureStillValid
        ? data.provenance!.creator_key
        : (args.importer_key ?? data.provenance?.creator_key ?? "imported"),
      creator_signature: signatureStillValid ? data.provenance!.creator_signature : null,
    });

    if (ped.node_annotations && ped.node_annotations.length > 0) {
      for (const ann of ped.node_annotations) {
        exec(
          "INSERT INTO pedigree_node_annotations (pedigree_id, node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes, affected_status, carrier_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))",
          [
            created.id,
            ann.node_id ?? "",
            ann.hpo_terms ?? null,
            ann.omim_ids ?? null,
            ann.variant_hgvs ?? null,
            ann.test_results ?? null,
            ann.clinical_notes ?? null,
            ann.affected_status ?? "unknown",
            ann.carrier_status ?? "unknown",
          ],
        );
      }
    }

    if (ped.phenotypes && ped.phenotypes.length > 0) {
      for (const ph of ped.phenotypes) {
        exec(
          "INSERT INTO pedigree_phenotypes (pedigree_id, condition_name, omim_id, hpo_terms, inheritance_mode, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))",
          [
            created.id,
            ph.condition_name ?? "",
            ph.omim_id ?? null,
            ph.hpo_terms ?? null,
            ph.inheritance_mode ?? null,
            ph.notes ?? null,
          ],
        );
      }
    }

    if (ped.version_history && ped.version_history.length > 0) {
      for (const v of ped.version_history) {
        exec(
          "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data, canvas_hash, saver_key, saver_signature, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [
            created.id,
            v.version_number,
            v.label ?? null,
            v.canvas_data,
            v.canvas_hash ?? null,
            v.saver_key ?? null,
            v.saver_signature ?? null,
            v.created_at ?? new Date().toISOString(),
          ],
        );
      }
    }

    return created;
  });
}

export function import_pedigree_legacy(args: { path: string }): LegacyImportSummary {
  throw new Error("Legacy database import is only available in desktop mode");
}

export async function backup_database(args?: { passphrase?: string }): Promise<string> {
  const { exportDb } = await import("../db");
  const { getOrCreateDbKey, encryptDbBlob, deriveKeyFromPassphrase } = await import("../crypto-store");
  const { bytesToBase64 } = await import("./shareCodec");
  const data = await exportDb();

  if (args?.passphrase && args.passphrase.trim().length > 0) {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const iterations = 256_000;
    const key = await deriveKeyFromPassphrase(args.passphrase.trim(), salt, iterations);
    const { ciphertext, iv } = await encryptDbBlob(data, key);

    return JSON.stringify({
      v: "ppro-encrypted-backup-v2",
      kdf: "PBKDF2-HMAC-SHA512",
      iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(ciphertext),
      created_at: new Date().toISOString(),
    });
  }

  // Device-local backup using device key
  const key = await getOrCreateDbKey();
  const { ciphertext, iv } = await encryptDbBlob(data, key);

  return JSON.stringify({
    v: "ppro-encrypted-backup-v1",
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
    created_at: new Date().toISOString(),
  });
}

export async function restore_database(args: { backup_data: string; passphrase?: string }): Promise<void> {
  let dbBytes: Uint8Array;

  try {
    const parsed = JSON.parse(args.backup_data);
    const { getOrCreateDbKey, decryptDbBlob, deriveKeyFromPassphrase } = await import("../crypto-store");
    const { base64ToBytes } = await import("./shareCodec");

    if (parsed?.v === "ppro-encrypted-backup-v2" && parsed.ciphertext && parsed.iv) {
      if (!parsed.salt) {
        throw new Error("Invalid v2 backup: missing PBKDF2 salt");
      }
      if (!args.passphrase || args.passphrase.trim().length === 0) {
        throw new Error("Passphrase required to restore this encrypted backup");
      }
      const salt = base64ToBytes(parsed.salt);
      const iterations = typeof parsed.iterations === "number" ? parsed.iterations : 256_000;
      const key = await deriveKeyFromPassphrase(args.passphrase.trim(), salt, iterations);
      const iv = base64ToBytes(parsed.iv);
      const ciphertext = base64ToBytes(parsed.ciphertext);
      dbBytes = await decryptDbBlob(ciphertext, iv, key);
    } else if (parsed?.v === "ppro-encrypted-backup-v1" && parsed.ciphertext && parsed.iv) {
      const key = await getOrCreateDbKey(args.passphrase);
      const iv = base64ToBytes(parsed.iv);
      const ciphertext = base64ToBytes(parsed.ciphertext);
      dbBytes = await decryptDbBlob(ciphertext, iv, key);
    } else {
      throw new Error("Unknown backup payload format");
    }
  } catch (err) {
    // Fallback: legacy unencrypted SQLite binary dump
    try {
      const raw = atob(args.backup_data);
      if (raw.length < 16 || !raw.startsWith("SQLite format 3\0")) {
        throw new Error("Invalid backup file");
      }
      dbBytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) dbBytes[i] = raw.charCodeAt(i);
    } catch {
      throw new Error(
        "Invalid backup file: failed to decrypt backup payload. " +
          (err instanceof Error ? err.message : "Ensure correct passphrase or backup file."),
      );
    }
  }

  const { exportDb, importDb } = await import("../db");
  try {
    const currentBytes = await exportDb();
    const { getOrCreateDbKey, encryptDbBlob } = await import("../crypto-store");
    const { set, createStore, keys, del } = await import("idb-keyval");
    const key = await getOrCreateDbKey();
    const { ciphertext, iv } = await encryptDbBlob(currentBytes, key);
    const safetyStore = createStore("pedigree_pro", "safety_backups");
    const newSnapshotId = `pre_restore_${Date.now()}`;
    await set(newSnapshotId, { ciphertext, iv, created_at: new Date().toISOString() }, safetyStore);

    // Prune safety snapshots to keep at most the latest 2
    const allKeys = await keys(safetyStore);
    const snapshotKeys = allKeys
      .filter((k): k is string => typeof k === "string" && k.startsWith("pre_restore_"))
      .sort();
    while (snapshotKeys.length > 2) {
      const oldest = snapshotKeys.shift()!;
      await del(oldest, safetyStore);
    }
  } catch (safetyErr) {
    console.warn("[restore_database] Could not create pre-restore safety snapshot:", safetyErr);
  }

  await importDb(dbBytes);
}

export async function get_safety_snapshots(): Promise<import("./types").SafetySnapshot[]> {
  try {
    const { createStore, keys, get } = await import("idb-keyval");
    const safetyStore = createStore("pedigree_pro", "safety_backups");
    const allKeys = await keys(safetyStore);
    const snapshotKeys = allKeys
      .filter((k): k is string => typeof k === "string" && k.startsWith("pre_restore_"))
      .sort()
      .reverse();

    const snapshots: import("./types").SafetySnapshot[] = [];
    for (const key of snapshotKeys) {
      const data = await get<{ created_at?: string }>(key, safetyStore);
      if (data?.created_at) {
        snapshots.push({ id: key, created_at: data.created_at });
      }
    }
    return snapshots;
  } catch (err) {
    console.warn("[get_safety_snapshots] Failed to load safety snapshots:", err);
    return [];
  }
}

export async function restore_safety_snapshot(args: { snapshot_id: string }): Promise<void> {
  const { createStore, get } = await import("idb-keyval");
  const { getOrCreateDbKey, decryptDbBlob } = await import("../crypto-store");
  const { importDb } = await import("../db");
  const safetyStore = createStore("pedigree_pro", "safety_backups");
  const snapshot = await get<{ ciphertext?: Uint8Array; iv?: Uint8Array }>(args.snapshot_id, safetyStore);

  if (!snapshot || !snapshot.ciphertext || !snapshot.iv) {
    throw new Error(`Safety snapshot not found or corrupted: ${args.snapshot_id}`);
  }

  const key = await getOrCreateDbKey();
  const dbBytes = await decryptDbBlob(snapshot.ciphertext, snapshot.iv, key);
  await importDb(dbBytes);
}

export async function rotate_key(): Promise<void> {
  throw new Error("Key rotation is not yet fully implemented in browser mode. Use desktop mode for this feature.");
}

export async function import_pedigree_from_json(args: {
  json_content: string;
  importer_key?: string;
}): Promise<Pedigree> {
  if (args.json_content.length > 15 * 1024 * 1024) {
    throw new Error("Import content exceeds maximum permitted size of 15MB");
  }
  return import_pedigree_native({
    path: args.json_content,
    importer_key: args.importer_key,
  });
}

export async function wipe_all_data(): Promise<void> {
  await wipeBrowserDatabase();
}

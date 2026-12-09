import { sanitizeCanvasData } from "./canvas-sanitize";
import { optionalText } from "./ppro-sanitize-fields";
import type { PproExport, PproProvenance } from "./types";

function sanitizeNodeAnnotations(raw: unknown): any[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((ann: any) => {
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
  }).filter(Boolean) as any[];
}

function sanitizePhenotypes(raw: unknown): any[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((ph: any) => {
    if (!ph || typeof ph !== "object") return null;
    return {
      condition_name: String(ph.condition_name ?? ""),
      omim_id: optionalText(ph.omim_id),
      hpo_terms: optionalText(ph.hpo_terms),
      inheritance_mode: optionalText(ph.inheritance_mode),
      notes: optionalText(ph.notes),
    };
  }).filter(Boolean) as any[];
}

function sanitizeVersionEntry(v: any): Record<string, unknown> | null {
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
}

function sanitizeVersionHistory(raw: unknown): any[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeVersionEntry).filter(Boolean) as any[];
}

function sanitizeProvenance(raw: any): PproProvenance {
  const prov = raw || {};
  return {
    creator_key: String(prov.creator_key ?? ""),
    creator_signature: optionalText(prov.creator_signature),
    exported_at: String(prov.exported_at ?? new Date().toISOString()),
    exported_by_key: String(prov.exported_by_key ?? ""),
    export_signature: optionalText(prov.export_signature),
  };
}

/** Rejects payloads whose header is not a supported .ppro pedigree export. */
function checkExportHeader(raw: unknown): void {
  if (!raw || typeof raw !== "object") {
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
}

export function validatePproExport(raw: unknown): PproExport {
  checkExportHeader(raw);
  const data = raw as any;
  const ped = data.pedigree as any;

  const canvasData = sanitizeCanvasData(ped.canvas_data);
  if (canvasData.nodes.length > 10000 || canvasData.edges.length > 10000) {
    throw new Error("Import rejected: node or edge count exceeds limit (10,000)");
  }

  const nodeAnnotations = sanitizeNodeAnnotations(ped.node_annotations);
  const phenotypes = sanitizePhenotypes(ped.phenotypes);
  const versionHistory = sanitizeVersionHistory(ped.version_history);
  if (versionHistory.length > 100) {
    throw new Error("Import rejected: version history count exceeds limit (100)");
  }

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
    provenance: sanitizeProvenance(data.provenance),
  };
}

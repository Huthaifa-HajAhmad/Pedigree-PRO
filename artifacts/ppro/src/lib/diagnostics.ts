/**
 * Pedigree PRO — Zero-PHI Diagnostics Ring Buffer
 *
 * Records bounded numeric/boolean telemetry milestones in memory for crash
 * recovery and bug reports. Never accepts free-form strings, patient identifiers,
 * clinical labels, or stack traces containing PHI.
 */

export type DiagnosticEventName =
  "canvas_loaded" | "auto_layout" | "pedigree_saved" | "version_saved" | "import_parsed" | "import_completed";

export interface DiagnosticEntry {
  event: DiagnosticEventName;
  ts: number;
  metrics: Record<string, number | boolean>;
}

const MAX_DIAGNOSTIC_ENTRIES = 100;
const entries: DiagnosticEntry[] = [];

function sanitizeMetrics(raw?: Record<string, number | boolean>): Record<string, number | boolean> {
  const clean: Record<string, number | boolean> = {};
  if (!raw || typeof raw !== "object") return clean;

  for (const [key, value] of Object.entries(raw)) {
    if ((typeof value === "number" && Number.isFinite(value)) || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return clean;
}

export function recordDiagnostic(event: DiagnosticEventName, metrics?: Record<string, number | boolean>): void {
  if (entries.length >= MAX_DIAGNOSTIC_ENTRIES) {
    entries.shift();
  }
  entries.push({
    event,
    ts: Date.now(),
    metrics: sanitizeMetrics(metrics),
  });
}

export function getDiagnosticsEntries(): ReadonlyArray<DiagnosticEntry> {
  return entries.map((e) => ({ ...e, metrics: { ...e.metrics } }));
}

export function getDiagnosticsReport(): string {
  return JSON.stringify(
    {
      format: "ppro-diagnostics-v1",
      entryCount: entries.length,
      entries: getDiagnosticsEntries(),
    },
    null,
    2,
  );
}

export function clearDiagnostics(): void {
  entries.length = 0;
}

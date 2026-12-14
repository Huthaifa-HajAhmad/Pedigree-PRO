import { describe, it, expect, beforeEach } from "vitest";
import { clearDiagnostics, getDiagnosticsEntries, getDiagnosticsReport, recordDiagnostic } from "@/lib/diagnostics";

describe("Zero-PHI Diagnostics Ring Buffer", () => {
  beforeEach(() => {
    clearDiagnostics();
  });

  it("caps stored entries at 100 using FIFO eviction", () => {
    for (let i = 0; i < 125; i++) {
      recordDiagnostic("auto_layout", { nodeCount: i, liveMode: false });
    }
    const entries = getDiagnosticsEntries();
    expect(entries).toHaveLength(100);
    expect(entries[0]?.metrics.nodeCount).toBe(25);
    expect(entries[99]?.metrics.nodeCount).toBe(124);
  });

  it("strips non-finite numbers and string/object PHI fields at runtime", () => {
    const poisoned = {
      nodeCount: 12,
      valid: true,
      badNaN: Number.NaN,
      badInf: Number.POSITIVE_INFINITY,
      label: "Jane Doe",
      dob: "1985-04-12",
      notes: "BRCA1 c.5266dupC",
      nested: { secret: "PHI" },
    } as unknown as Record<string, number | boolean>;

    recordDiagnostic("canvas_loaded", poisoned);

    const [entry] = getDiagnosticsEntries();
    expect(entry?.metrics).toEqual({ nodeCount: 12, valid: true });

    const report = getDiagnosticsReport();
    expect(report).toContain("ppro-diagnostics-v1");
    expect(report).not.toContain("Jane Doe");
    expect(report).not.toContain("1985-04-12");
    expect(report).not.toContain("BRCA1");
    expect(report).not.toContain("PHI");
  });
});

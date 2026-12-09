import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, renderHook, act, waitFor } from "@testing-library/react";
import { ClinicalGroup } from "@/features/pedigree-editor/toolbar/groups/ClinicalGroup";
import { HelpGroup } from "@/features/pedigree-editor/toolbar/groups/HelpGroup";
import { useCanvasExportHandlers } from "@/pages/pedigree-canvas/useCanvasExportHandlers";

// Each spy counts module evaluations. A static import evaluates the module before any test runs.
const spies = vi.hoisted(() => ({
  templateGalleryLoads: vi.fn(),
  helpContentLoads: vi.fn(),
  exportModuleLoads: vi.fn(),
  exportPDF: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/features/pedigree-editor/toolbar/groups/clinical/TemplateGalleryDialog", async (importOriginal) => {
  spies.templateGalleryLoads();
  return importOriginal<typeof import("@/features/pedigree-editor/toolbar/groups/clinical/TemplateGalleryDialog")>();
});

vi.mock("@/features/pedigree-editor/toolbar/groups/help/HelpContent", async (importOriginal) => {
  spies.helpContentLoads();
  return importOriginal<typeof import("@/features/pedigree-editor/toolbar/groups/help/HelpContent")>();
});

vi.mock("@/lib/export-pedigree", async (importOriginal) => {
  spies.exportModuleLoads();
  const actual = await importOriginal<typeof import("@/lib/export-pedigree")>();
  return { ...actual, exportPDF: spies.exportPDF };
});

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: spies.toast }) }));

/** Wraps the clinical group with its open state, so the test can press the Templates button. */
function ClinicalHarness() {
  const [showTemplates, setShowTemplates] = useState(false);
  return (
    <ClinicalGroup
      showTemplates={showTemplates}
      setShowTemplates={setShowTemplates}
      showRiskPanel={false}
      setShowRiskPanel={() => {}}
      showValidation={false}
      setShowValidation={() => {}}
      showLegend={false}
      setShowLegend={() => {}}
      validation={{ errorCount: 0, warningCount: 0 }}
      templates={[]}
      buildTemplate={() => ({ nodes: [], edges: [], annotations: [] })}
      updateCanvas={() => {}}
      canvasNodes={[]}
      canvasEdges={[]}
      openConfirm={() => {}}
      runAutoLayout={() => {}}
    />
  );
}

describe("Template gallery after lazy loading", () => {
  it("is not loaded until the Templates button is pressed", () => {
    render(<ClinicalHarness />);
    expect(spies.templateGalleryLoads).not.toHaveBeenCalled();
  });

  it("opens, and closes with Escape once its code has loaded", async () => {
    render(<ClinicalHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Pedigree templates" }));
    expect(await screen.findByText("Template Library", {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByText("Template Library")).toBeNull());
  });
});

describe("Help dialog after lazy loading", () => {
  it("does not load its content until the Help button is pressed", () => {
    render(<HelpGroup />);
    expect(spies.helpContentLoads).not.toHaveBeenCalled();
  });

  it("opens, and returns focus to the Help button when closed with Escape", async () => {
    render(<HelpGroup />);
    const trigger = screen.getByRole("button", { name: "Help & shortcuts" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(await screen.findByText("Help Center", {}, { timeout: 5000 })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByText("Help Center")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});

describe("Export actions after lazy loading", () => {
  const ctx = {
    state: { canvas: { nodes: [], edges: [], annotations: [] } },
    ops: {},
    pedigree: { id: 1, title: "Family", patient_id: null, notes: null },
    profiles: [],
    dispatch: vi.fn(),
  } as unknown as Parameters<typeof useCanvasExportHandlers>[0];
  const riskSettings = { penetrance: {}, carrierFrequency: {} } as unknown as Parameters<typeof useCanvasExportHandlers>[1];

  it("does not load the exporters when the handlers are created", () => {
    renderHook(() => useCanvasExportHandlers(ctx, riskSettings));
    expect(spies.exportModuleLoads).not.toHaveBeenCalled();
  });

  it("runs the PDF exporter when PDF is chosen", async () => {
    const { result } = renderHook(() => useCanvasExportHandlers(ctx, riskSettings));
    await act(async () => {
      await result.current.handleExportPDF();
    });
    expect(spies.exportPDF).toHaveBeenCalledWith(expect.objectContaining({ title: "Family" }), ctx.state.canvas);
  });

  it("shows an error toast when the exporter fails", async () => {
    spies.exportPDF.mockRejectedValueOnce(new Error("disk full"));
    const { result } = renderHook(() => useCanvasExportHandlers(ctx, riskSettings));
    await act(async () => {
      await result.current.handleExportPDF();
    });
    expect(spies.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Export Failed", variant: "destructive" }));
  });
});

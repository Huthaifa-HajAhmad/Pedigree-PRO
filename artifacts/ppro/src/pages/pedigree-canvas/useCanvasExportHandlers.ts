// Export actions for the canvas ribbon. Each one saves a version first, then exports, and reports failures with a toast.
import type * as ExportPedigree from "@/lib/export-pedigree";
import { useToast } from "@/hooks/use-toast";
import type { usePedigreeEditor } from "@/features/pedigree-editor/context";
import type { useRiskSettings } from "@/features/pedigree-editor/context/RiskSettingsContext";

type EditorContext = ReturnType<typeof usePedigreeEditor>;
type Exporters = typeof ExportPedigree;

export function useCanvasExportHandlers(ctx: EditorContext, riskSettings: ReturnType<typeof useRiskSettings>) {
  const { state, ops, pedigree, profiles, dispatch } = ctx;
  const { toast } = useToast();

  // The exporter code loads the first time an export runs, so it stays out of the editor's first load.
  const he = (run: (exporters: Exporters, args?: any) => void | Promise<void>, fmt: string) => async (args?: any) => {
    dispatch({ type: "SET_STATE", patch: { showExportMenu: false, exportingFormat: fmt } });
    try {
      if (ops.backgroundSaveVersion) {
        await ops.backgroundSaveVersion(`Auto-saved before ${fmt} Export`);
      }
      const exporters = await import("@/lib/export-pedigree");
      await run(exporters, args);
    } catch (err) {
      console.error(`Export to ${fmt} failed:`, err);
      toast({
        title: "Export Failed",
        description: `Unable to export pedigree as ${fmt}. Please try again.`,
        variant: "destructive",
      });
    } finally {
      dispatch({ type: "SET_STATE", patch: { exportingFormat: null } });
    }
  };

  const getExportInfo = () => ({
    title: pedigree?.title ?? "Pedigree",
    patientId: pedigree?.patient_id ?? null,
    notes: pedigree?.notes ?? null,
  });

  return {
    handleExportReport: he((x) => x.exportClinicalReport(getExportInfo(), state.canvas, {
      penetrance: riskSettings.penetrance,
      carrierFrequency: riskSettings.carrierFrequency,
    }), "Report"),
    handleExportPDF: he((x) => x.exportPDF(getExportInfo(), state.canvas), "PDF"),
    handleExportPPTX: he((x) => x.exportPPTX(getExportInfo(), state.canvas), "PPTX"),
    handleExportPNG: he((x, opts) => x.exportPNG(getExportInfo(), state.canvas, opts), "PNG"),
    handleExportSVG: he((x, opts) => x.exportSVG(getExportInfo(), state.canvas, opts), "SVG"),
    handleExportPPRO: he(async (x) => {
      const firstProfile = profiles && profiles.length > 0 ? profiles[0] : null;
      const exporterKey = firstProfile ? firstProfile.public_key : "";
      await x.exportPPRO(pedigree?.id ?? 0, exporterKey, getExportInfo().title);
    }, "PPRO"),
    handleExportJSON: he((x) => x.exportJSON(getExportInfo(), state.canvas), "JSON"),
    handleExportPED: he((x) => x.exportPED(getExportInfo(), state.canvas), "PED"),
  };
}

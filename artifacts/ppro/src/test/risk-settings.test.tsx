import { it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RiskSettingsProvider, useRiskSettings } from "@/features/pedigree-editor/context/RiskSettingsContext";
import { RiskPanelSidebar } from "@/features/pedigree-editor/panels/RiskCalculatorPanel";
import { exportClinicalReport } from "@/lib/exporters/clinicalReportExporter";
import type { ExportCanvas } from "@/lib/exporters/types";
import * as capture from "@/lib/exporters/svgCapture";
import * as downloads from "@/lib/exporters/utils";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";

afterEach(() => {
  vi.restoreAllMocks();
});

// Two unaffected parents with an affected child: a recessive family that needs a carrier frequency.
const family: ExportCanvas = {
  nodes: [
    { id: "f", type: "male", affected: false, carrier: false, deceased: false, proband: false, label: "F", age: "", x: 0, y: 0 },
    { id: "m", type: "female", affected: false, carrier: false, deceased: false, proband: false, label: "M", age: "", x: 120, y: 0 },
    { id: "c", type: "male", affected: true, carrier: false, deceased: false, proband: true, label: "C", age: "", x: 60, y: 120 },
  ],
  edges: [
    { id: "couple", type: "couple", sourceId: "f", targetId: "m" },
    { id: "to-f", type: "parent-child", sourceId: "f", targetId: "c" },
    { id: "to-m", type: "parent-child", sourceId: "m", targetId: "c" },
  ],
};

function ReportButton({ canvas }: { canvas: ExportCanvas }) {
  const { penetrance, carrierFrequency } = useRiskSettings();
  return (
    <button type="button" onClick={() => void exportClinicalReport({ title: "Test" }, canvas, { penetrance, carrierFrequency })}>
      Export report
    </button>
  );
}

function Host({ open }: { open: boolean }) {
  return (
    <RiskSettingsProvider>
      {open && <RiskPanelSidebar canvas={family} mode="AR" onModeChange={() => {}} onClose={() => {}} />}
    </RiskSettingsProvider>
  );
}

function readPdfText(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

it("sends the carrier frequency and penetrance typed in the panel to the clinical PDF", async () => {
  vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: PNG, vb: { x: 0, y: 0, w: 100, h: 100 } });
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  render(
    <RiskSettingsProvider>
      <RiskPanelSidebar canvas={family} mode="AR" onModeChange={() => {}} onClose={() => {}} />
      <ReportButton canvas={family} />
    </RiskSettingsProvider>,
  );
  fireEvent.change(screen.getByLabelText("Population Carrier Rate"), { target: { value: String(1 / 50) } });
  fireEvent.change(screen.getByLabelText("Penetrance (%)"), { target: { value: "80" } });
  fireEvent.click(screen.getByRole("button", { name: "Export report" }));
  await waitFor(() => expect(downloadSpy).toHaveBeenCalled(), { timeout: 5000 });
  const pdf = await readPdfText(downloadSpy.mock.calls[0]![0] as Blob);
  expect(pdf).toContain("Carrier frequency used: 1 in 50");
  expect(pdf).toContain("Penetrance used: 80%");
});

it("keeps the carrier frequency and penetrance after the panel is closed and reopened", () => {
  const view = render(<Host open />);
  fireEvent.change(screen.getByLabelText("Population Carrier Rate"), { target: { value: String(1 / 50) } });
  fireEvent.change(screen.getByLabelText("Penetrance (%)"), { target: { value: "80" } });

  view.rerender(<Host open={false} />);
  expect(screen.queryByLabelText("Penetrance (%)")).toBeNull();

  view.rerender(<Host open />);
  expect((screen.getByLabelText("Penetrance (%)") as HTMLInputElement).value).toBe("80");
  expect((screen.getByLabelText("Population Carrier Rate") as HTMLSelectElement).value).toBe(String(1 / 50));
});

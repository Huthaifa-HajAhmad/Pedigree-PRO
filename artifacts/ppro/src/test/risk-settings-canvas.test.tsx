import { it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RiskSettingsProvider, useRiskSettings } from "@/features/pedigree-editor/context/RiskSettingsContext";
import type { RiskSettings } from "@/lib/risk-settings-canvas";

// Shows the provider's values and lets the test change them, as the calculator panel does.
function Probe() {
  const risk = useRiskSettings();
  return (
    <div>
      <input aria-label="Penetrance text" value={risk.penetranceText} onChange={(e) => risk.setPenetranceText(e.target.value)} />
      <button type="button" onClick={() => risk.setCarrierFrequency(0.02)}>Set carrier 1 in 50</button>
      <output aria-label="Penetrance value">{String(risk.penetrance)}</output>
    </div>
  );
}

// The provider keeps the settings in the pedigree canvas. It reports each change through onStoredChange.
it("reports a typed penetrance as a fraction", () => {
  const onStoredChange = vi.fn();
  render(<RiskSettingsProvider stored={{}} onStoredChange={onStoredChange}><Probe /></RiskSettingsProvider>);
  fireEvent.change(screen.getByLabelText("Penetrance text"), { target: { value: "80" } });
  expect(onStoredChange).toHaveBeenLastCalledWith({ penetrance: 0.8 });
});

it("reports a carrier frequency and keeps the penetrance already saved", () => {
  const onStoredChange = vi.fn();
  render(<RiskSettingsProvider stored={{ penetrance: 0.5 }} onStoredChange={onStoredChange}><Probe /></RiskSettingsProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Set carrier 1 in 50" }));
  expect(onStoredChange).toHaveBeenLastCalledWith({ penetrance: 0.5, carrierFrequency: 0.02 });
});

// An invalid entry is saved as unset, but the text stays in the box so the user can see and fix it.
it("saves an invalid penetrance as unset and keeps the typed text", () => {
  const onStoredChange = vi.fn();
  render(<RiskSettingsProvider stored={{}} onStoredChange={onStoredChange}><Probe /></RiskSettingsProvider>);
  fireEvent.change(screen.getByLabelText("Penetrance text"), { target: { value: "abc" } });
  expect(onStoredChange).toHaveBeenLastCalledWith({ penetrance: undefined });
  expect((screen.getByLabelText("Penetrance text") as HTMLInputElement).value).toBe("abc");
});

// Undo, or a copy restored from a version, changes the saved value from outside the box. The box must follow it.
it("shows a penetrance that changed from outside the provider", () => {
  const view = render(<RiskSettingsProvider stored={{ penetrance: 0.25 }}><Probe /></RiskSettingsProvider>);
  expect((screen.getByLabelText("Penetrance text") as HTMLInputElement).value).toBe("25");
  view.rerender(<RiskSettingsProvider stored={{ penetrance: 0.5 }}><Probe /></RiskSettingsProvider>);
  expect((screen.getByLabelText("Penetrance text") as HTMLInputElement).value).toBe("50");
  expect(screen.getByLabelText("Penetrance value").textContent).toBe("0.5");
});

it("keeps typed values while mounted when there is no change handler", () => {
  const view = render(<RiskSettingsProvider><Probe /></RiskSettingsProvider>);
  fireEvent.change(screen.getByLabelText("Penetrance text"), { target: { value: "80" } });
  view.rerender(<RiskSettingsProvider><Probe /></RiskSettingsProvider>);
  expect(screen.getByLabelText("Penetrance value").textContent).toBe("0.8");
});

it("uses the saved penetrance when first mounted", () => {
  const saved: RiskSettings = { penetrance: 0.33 };
  render(<RiskSettingsProvider stored={saved}><Probe /></RiskSettingsProvider>);
  expect((screen.getByLabelText("Penetrance text") as HTMLInputElement).value).toBe("33");
});

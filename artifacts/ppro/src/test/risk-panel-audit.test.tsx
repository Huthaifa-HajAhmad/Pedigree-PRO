import { it, expect, vi } from "vitest";
import type { ReactElement } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { RiskCalculatorPanel, RiskPanelSidebar } from "@/features/pedigree-editor/panels/RiskCalculatorPanel";
import { RiskSettingsProvider } from "@/features/pedigree-editor/context/RiskSettingsContext";

// The sidebar reads the shared risk settings, so every render needs the provider.
function withSettings(ui: ReactElement) {
  return <RiskSettingsProvider>{ui}</RiskSettingsProvider>;
}

it("identifies a strong model estimate as model-based", () => {
  render(<RiskCalculatorPanel result={{ entries: [], basis: [], confidence: "strong" }}
    mode="AD" onModeChange={() => {}} />);
  expect(screen.queryByText(/model-based/i)).toBeTruthy();
});

it("shows every stated assumption, including the penetrance note", () => {
  render(<RiskCalculatorPanel result={{
    entries: [{ label: "Risk each child inherits the variant (assumes full penetrance)", value: 0.5, percent: "50%", tier: "moderate", kind: "transmission", subject: "child" }],
    basis: ["Individual is affected. Their genotype is not tested.", "No penetrance value was supplied."],
    confidence: "inferred",
  }} mode="AD" onModeChange={() => {}} />);
  expect(screen.getByText("Individual is affected. Their genotype is not tested.")).toBeTruthy();
  expect(screen.getByText("No penetrance value was supplied.")).toBeTruthy();
});

it("starts without a population carrier frequency", () => {
  render(withSettings(<RiskPanelSidebar canvas={{nodes: [], edges: []}} mode="AR" onModeChange={() => {}} onClose={() => {}} />));
  expect((screen.getByLabelText("Population Carrier Rate") as HTMLSelectElement).value).toBe("");
});

it("reports X-linked inbreeding separately from autosomal inbreeding", () => {
  render(withSettings(<RiskPanelSidebar canvas={{nodes: [], edges: []}} mode="XLR" onModeChange={() => {}} onClose={() => {}} />));
  expect(screen.getByText("X-linked inbreeding")).toBeTruthy();
});

it("does not recalculate genetic risk when only a position changes", async () => {
  const risk = await import("@/lib/risk-calculator");
  const spy = vi.spyOn(risk, "computeRisk");
  const individual = { id: "p", type: "male" as const, affected: false, carrier: false, deceased: false, proband: true, label: "P", age: "", x: 10, y: 20 };
  const props = { mode: "AR" as const, onModeChange: () => {}, onClose: () => {} };
  const view = render(withSettings(<RiskPanelSidebar {...props} canvas={{ nodes: [individual], edges: [] }} />));
  const calls = spy.mock.calls.length;
  view.rerender(withSettings(<RiskPanelSidebar {...props} canvas={{ nodes: [{ ...individual, x: 50 }], edges: [] }} />));
  expect(spy.mock.calls.length).toBe(calls);
  view.rerender(withSettings(<RiskPanelSidebar {...props} canvas={{ nodes: [{ ...individual, affected: true }], edges: [] }} />));
  expect(spy.mock.calls.length).toBeGreaterThan(calls);
  spy.mockRestore();
});

const affectedProband = { id: "p", type: "male" as const, affected: true, carrier: false, deceased: false, proband: true, label: "P", age: "", x: 0, y: 0 };
const unaffectedSibling = { id: "q", type: "female" as const, affected: false, carrier: false, deceased: false, proband: false, label: "Q", age: "", x: 120, y: 0 };

it("applies the penetrance typed into the panel to the disease figures", () => {
  render(withSettings(<RiskPanelSidebar canvas={{ nodes: [affectedProband], edges: [] }} mode="AD" onModeChange={() => {}} onClose={() => {}} />));
  fireEvent.change(screen.getByLabelText("Penetrance (%)"), { target: { value: "80" } });
  // Child disease figure: 0.5 × 0.8 = 40%.
  expect(screen.getByText("Risk each child is affected (penetrance 80%)")).toBeTruthy();
});

it("shows a message and does not apply a penetrance outside 1 to 100%", () => {
  render(withSettings(<RiskPanelSidebar canvas={{ nodes: [affectedProband], edges: [] }} mode="AD" onModeChange={() => {}} onClose={() => {}} />));
  fireEvent.change(screen.getByLabelText("Penetrance (%)"), { target: { value: "150" } });
  expect(screen.getByRole("alert").textContent).toMatch(/from 1 to 100/);
  expect(screen.getByLabelText("Penetrance (%)").getAttribute("aria-invalid")).toBe("true");
  expect(screen.queryByText(/is affected \(penetrance/)).toBeNull();
  expect(screen.getByText("Risk each child inherits the variant (assumes full penetrance)")).toBeTruthy();
});

it("explains that full penetrance is assumed when the penetrance box is empty", () => {
  render(withSettings(<RiskPanelSidebar canvas={{ nodes: [affectedProband], edges: [] }} mode="AD" onModeChange={() => {}} onClose={() => {}} />));
  expect(screen.getByText("Leave empty to assume full penetrance.")).toBeTruthy();
  expect(screen.getByText(/No penetrance value was supplied/)).toBeTruthy();
});

it("shows the affected person's own figure, not their child's 50%, in the member list when no penetrance is set", () => {
  render(withSettings(<RiskPanelSidebar canvas={{ nodes: [affectedProband, unaffectedSibling], edges: [] }} mode="AD" onModeChange={() => {}} onClose={() => {}} />));
  expect(screen.getByRole("button", { name: /P ★/ }).textContent).toMatch(/100%/);
  expect(screen.getByRole("button", { name: /P ★/ }).textContent).not.toMatch(/50%/);
  expect(screen.queryByText(/disease risk at/i)).toBeNull();
});

it("shows each member's disease figure, labelled with the penetrance, when penetrance is set", () => {
  render(withSettings(<RiskPanelSidebar canvas={{ nodes: [affectedProband, unaffectedSibling], edges: [] }} mode="AD" onModeChange={() => {}} onClose={() => {}} />));
  fireEvent.change(screen.getByLabelText("Penetrance (%)"), { target: { value: "80" } });
  expect(screen.getByText(/disease risk at 80% penetrance/i)).toBeTruthy();
  // The proband is affected, so their own figure is 100%. Their child's 40% disease figure is not shown on their row.
  const probandRow = screen.getByRole("button", { name: /P ★/ });
  expect(probandRow.textContent).toMatch(/100%/);
  expect(probandRow.textContent).not.toMatch(/40%/);
  // The unaffected sibling has no disease figure, so the row shows a dash rather than a made-up number.
  expect(screen.getByRole("button", { name: /\bQ\b/ }).textContent).toMatch(/—/);
});

import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { RiskCalculatorPanel, RiskPanelSidebar } from "@/features/pedigree-editor/panels/RiskCalculatorPanel";
import { RiskSettingsProvider } from "@/features/pedigree-editor/context/RiskSettingsContext";
import { computeRisk, type InheritanceMode } from "@/lib/risk-calculator";

// Golden test: pins the markup of the risk calculator panel and sidebar, including the carrier-rate and penetrance
// controls after the person changes them. Figures come from computeRisk, so a change in the maths also shows here.

afterEach(() => cleanup());

const node = (id: string, type: PedigreeNode["type"], extra: Partial<PedigreeNode> = {}): PedigreeNode =>
  ({ id, type, x: 0, y: 0, affected: false, carrier: false, label: id, age: "", ...extra }) as PedigreeNode;
const link = (type: string, sourceId: string, targetId: string): PedigreeEdge =>
  ({ id: `${sourceId}-${targetId}`, type, sourceId, targetId }) as PedigreeEdge;

const AFFECTED_PROBAND_FAMILY = {
  nodes: [
    node("father", "male", { affected: true }),
    node("mother", "female"),
    node("proband", "male", { affected: true, proband: true }),
    node("sibling", "female"),
  ],
  edges: [link("couple", "father", "mother"), link("parent-child", "father", "proband"), link("parent-child", "mother", "proband"),
    link("parent-child", "father", "sibling"), link("parent-child", "mother", "sibling")],
};

// First cousins marry, so the child has an inbreeding coefficient above zero.
const COUSIN_FAMILY = {
  nodes: [
    node("gp", "male"), node("k1", "female"), node("k2", "male"),
    node("c1", "female", { carrier: true }), node("c2", "male"),
    node("pro", "female", { proband: true, label: "Proband" }),
  ],
  edges: [
    link("parent-child", "gp", "k1"), link("parent-child", "gp", "k2"),
    link("parent-child", "k1", "c1"), link("parent-child", "k2", "c2"),
    link("consanguinity", "c1", "c2"),
    link("parent-child", "c1", "pro"), link("parent-child", "c2", "pro"),
  ],
};

function withSettings(ui: ReactElement) {
  return <RiskSettingsProvider onStoredChange={vi.fn()}>{ui}</RiskSettingsProvider>;
}

function markupOf(ui: ReactElement, interact?: (container: HTMLElement) => void): string {
  const { container } = render(withSettings(ui));
  interact?.(container);
  const html = container.innerHTML;
  cleanup();
  return html;
}

const SIDEBAR_PROPS = { onModeChange: () => {}, onClose: () => {} };

describe("risk calculator panel: golden markup", () => {
  it("pins the result card for each confidence level", () => {
    const results = {
      "inferred, affected parent": computeRisk(AFFECTED_PROBAND_FAMILY.nodes, AFFECTED_PROBAND_FAMILY.edges, "sibling", "AD", undefined, 0.8),
      "strong, carrier daughter": computeRisk(COUSIN_FAMILY.nodes, COUSIN_FAMILY.edges, "c1", "XLR", undefined, 0.5),
      "assumed, unknown parent": computeRisk(COUSIN_FAMILY.nodes, COUSIN_FAMILY.edges, "pro", "AR", undefined, undefined),
    };
    const markup = Object.fromEntries(Object.entries(results).map(([name, result]) => [
      name,
      markupOf(<RiskCalculatorPanel result={result} mode={result.entries[0] ? "AD" : "AR"} onModeChange={() => {}} />),
    ]));
    expect(JSON.stringify(markup, null, 1)).toMatchFileSnapshot("./fixtures/risk-panel-result-golden.json");
  });

  it("pins the sidebar for each family and mode", () => {
    const cases: [string, ReactElement][] = [
      ["empty canvas, autosomal recessive", <RiskPanelSidebar key="a" canvas={{ nodes: [], edges: [] }} mode="AR" {...SIDEBAR_PROPS} />],
      ["empty canvas, X-linked recessive", <RiskPanelSidebar key="b" canvas={{ nodes: [], edges: [] }} mode="XLR" {...SIDEBAR_PROPS} />],
      ["affected proband, autosomal dominant", <RiskPanelSidebar key="c" canvas={AFFECTED_PROBAND_FAMILY} mode="AD" {...SIDEBAR_PROPS} />],
      ["cousin union, X-linked recessive", <RiskPanelSidebar key="d" canvas={COUSIN_FAMILY} mode="XLR" {...SIDEBAR_PROPS} />],
      ["cousin union, X-linked dominant", <RiskPanelSidebar key="e" canvas={COUSIN_FAMILY} mode={"XLD" as InheritanceMode} {...SIDEBAR_PROPS} />],
    ];
    const markup = Object.fromEntries(cases.map(([name, ui]) => [name, markupOf(ui)]));
    expect(JSON.stringify(markup, null, 1)).toMatchFileSnapshot("./fixtures/risk-panel-sidebar-golden.json");
  });

  it("pins the sidebar after the person sets a custom carrier rate and an invalid penetrance", () => {
    const ui = <RiskPanelSidebar canvas={COUSIN_FAMILY} mode="AR" {...SIDEBAR_PROPS} />;
    const markup = markupOf(ui, (container) => {
      fireEvent.change(container.querySelector("#carrier-rate-select")!, { target: { value: "-1" } });
      fireEvent.change(container.querySelector("#penetrance-input")!, { target: { value: "150" } });
    });
    expect(markup).toMatchFileSnapshot("./fixtures/risk-panel-custom-golden.html");
  });
});

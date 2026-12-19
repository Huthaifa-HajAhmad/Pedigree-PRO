import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { FeatureChipsEditor } from "@/features/pedigree-editor/panels/family-interview/FeatureChipsEditor";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import AboutPage from "@/pages/about";

function EditorHarness() {
  const [canvas, setCanvas] = useState<CanvasData>(() => seedBaseFamily().canvas);
  const proband = canvas.nodes.find((n) => n.id === "proband")!;
  return (
    <div>
      <span data-testid="features-json">{JSON.stringify(proband.features ?? [])}</span>
      <span data-testid="chips-json">{JSON.stringify(canvas.familyFeatureChips ?? [])}</span>
      <FeatureChipsEditor
        node={proband}
        familyFeatureChips={canvas.familyFeatureChips ?? []}
        onUpdateNode={(nodeId, updater) =>
          setCanvas((prev) => ({
            ...prev,
            nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
          }))
        }
        onUpdateCanvas={(updater) => setCanvas((prev) => updater(prev))}
      />
    </div>
  );
}

describe("FeatureChipsEditor HPO autocomplete", () => {
  it("adds free text without hpoId on Enter when no suggestion is highlighted", async () => {
    render(<EditorHarness />);
    const input = screen.getByRole("combobox", { name: "Add phenotype or feature" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Rare custom finding xyz" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const features = JSON.parse(screen.getByTestId("features-json").textContent || "[]");
    expect(features).toHaveLength(1);
    expect(features[0].text).toBe("Rare custom finding xyz");
    expect("hpoId" in features[0]).toBe(false);
  });

  it("lazy-loads HPO terms on focus, shows suggestions with HP ID and attribution footer, and stores text + hpoId on click", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { container } = render(<EditorHarness />);
    const input = screen.getByRole("combobox", { name: "Add phenotype or feature" });
    expect(input).toHaveAttribute("aria-expanded", "false");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "seiz" } });

    const listbox = await screen.findByRole("listbox", { name: "HPO term suggestions" });
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(listbox).toBeInTheDocument();
    expect(screen.getByText("HP:0001250")).toBeInTheDocument();
    expect(screen.getByText(/Suggestions: Human Phenotype Ontology \(2026-12-09\)/)).toBeInTheDocument();

    const a11yResults = await axe.run(container);
    expect(a11yResults.violations).toEqual([]);

    const seizureOption = screen.getByRole("option", { name: /Seizure.*HP:0001250/i });
    fireEvent.click(seizureOption);

    const features = JSON.parse(screen.getByTestId("features-json").textContent || "[]");
    expect(features).toHaveLength(1);
    expect(features[0]).toMatchObject({ text: "Seizure", hpoId: "HP:0001250" });

    const chips = JSON.parse(screen.getByTestId("chips-json").textContent || "[]");
    expect(chips).toEqual([{ text: "Seizure", hpoId: "HP:0001250" }]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("supports ArrowDown, ArrowUp, Enter, and Escape keyboard navigation", async () => {
    render(<EditorHarness />);
    const input = screen.getByRole("combobox", { name: "Add phenotype or feature" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "sensorineural" } });

    await screen.findByRole("listbox", { name: "HPO term suggestions" });
    const options = screen.getAllByRole("option");
    expect(options.length).toBeGreaterThanOrEqual(1);

    // ArrowDown highlights first option; ArrowUp returns to unhighlighted state
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", options[0]!.id);

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(options[0]).toHaveAttribute("aria-selected", "false");
    expect(input).not.toHaveAttribute("aria-activedescendant");

    // Escape closes the dropdown without losing draft text
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("listbox")).toBeNull();
    });
    expect((input as HTMLInputElement).value).toBe("sensorineural");

    // ArrowDown re-opens / highlights and Enter commits the suggestion
    fireEvent.change(input, { target: { value: "HP:0001250" } });
    await screen.findByRole("listbox", { name: "HPO term suggestions" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    const features = JSON.parse(screen.getByTestId("features-json").textContent || "[]");
    expect(features).toHaveLength(1);
    expect(features[0]).toMatchObject({ text: "Seizure", hpoId: "HP:0001250" });
  });

  it("renders required HPO attribution and citation on AboutPage", () => {
    vi.stubGlobal("__APP_VERSION__", "v1.5.1");
    try {
      render(<AboutPage />);
      expect(
        screen.getByText(/This service\/product uses the Human Phenotype Ontology \(version 2026-12-09\)/),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "http://www.human-phenotype-ontology.org" })).toBeInTheDocument();
      expect(screen.getByText(/Gargano MA, Matentzoglu N, Coleman B/)).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

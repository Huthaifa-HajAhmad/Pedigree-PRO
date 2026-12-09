import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PhenotypeStatusControl } from "@/features/pedigree-editor/panels/properties/PhenotypeStatusControl";

const NOT_RECORDED_NOTE = "Not recorded — risk figures use the Status setting below.";

describe("PhenotypeStatusControl", () => {
  it("offers Affected, Unaffected and Unknown (not examined) as one labelled radio group", () => {
    render(<PhenotypeStatusControl value="unknown" onChange={() => {}} />);
    expect(screen.getByRole("group", { name: "Phenotype" })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "Affected" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Unaffected" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Unknown (not examined)" })).toBeTruthy();
  });

  it("checks the option that matches the current status, and only that one", () => {
    render(<PhenotypeStatusControl value="unaffected" onChange={() => {}} />);
    expect((screen.getByRole("radio", { name: "Unaffected" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "Affected" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("radio", { name: "Unknown (not examined)" }) as HTMLInputElement).checked).toBe(false);
  });

  it("reports the chosen status when a different option is picked", () => {
    const onChange = vi.fn();
    render(<PhenotypeStatusControl value="unknown" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Affected" }));
    expect(onChange).toHaveBeenCalledWith("affected");
  });

  // No stored status: no option is selected, so the control does not suggest that a status was recorded.
  it("selects no option and says the status is not recorded when no status is stored", () => {
    render(<PhenotypeStatusControl value={undefined} onChange={() => {}} />);
    for (const radio of screen.getAllByRole("radio")) {
      expect((radio as HTMLInputElement).checked).toBe(false);
    }
    expect(screen.getByText(NOT_RECORDED_NOTE)).toBeTruthy();
  });

  it("drops the not-recorded note once a status is stored", () => {
    render(<PhenotypeStatusControl value="affected" onChange={() => {}} />);
    expect(screen.queryByText(NOT_RECORDED_NOTE)).toBeNull();
  });

  it("stores the option picked when no status was recorded before", () => {
    const onChange = vi.fn();
    render(<PhenotypeStatusControl value={undefined} onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Unaffected" }));
    expect(onChange).toHaveBeenCalledWith("unaffected");
  });

  it("clears a stored status back to not recorded", () => {
    const onChange = vi.fn();
    render(<PhenotypeStatusControl value="unaffected" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("offers Clear only when a status is stored", () => {
    render(<PhenotypeStatusControl value={undefined} onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
});

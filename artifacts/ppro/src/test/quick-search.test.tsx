import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickSearch } from "@/components/shell/QuickSearch";

let pedigrees = [
  { id: 2, title: "BRCA1 Cascade", patient_id: 7, updated_at: "2026-12-12 09:00:00" },
  { id: 3, title: "Lynch follow-up", patient_id: null, updated_at: "2026-12-13 09:00:00" },
];
let patients = [{ id: 7, first_name: "Elena", last_name: "Vance", updated_at: "2026-12-12 09:00:00" }];
let isLoading = false;
vi.mock("@workspace/api-client-react", () => ({
  useListPedigrees: () => ({ data: pedigrees, isLoading }),
  useListPatients: () => ({ data: patients, isLoading }),
}));

describe("QuickSearch", () => {
  beforeEach(() => window.history.replaceState(null, "", "/"));

  function open() {
    const onClose = vi.fn();
    render(<QuickSearch onClose={onClose} />);
    return { onClose, input: screen.getByRole("combobox") };
  }

  it("finds a patient and the pedigrees linked to them", () => {
    const { input } = open();
    fireEvent.change(input, { target: { value: "elena" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      expect.stringContaining("BRCA1 Cascade"),
      expect.stringContaining("Elena Vance"),
    ]);
  });

  it("opens the highlighted result with the arrow keys and Enter", () => {
    const { input, onClose } = open();
    fireEvent.change(input, { target: { value: "elena" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(window.location.pathname).toBe("/patients/7");
    expect(onClose).toHaveBeenCalled();
  });

  it("says when nothing matches, and Enter then does nothing", () => {
    const { input, onClose } = open();
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(screen.getByText(/no pedigrees or patients match/i)).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the arrow keys working when the list gets shorter", () => {
    const onClose = vi.fn();
    const { rerender } = render(<QuickSearch onClose={onClose} />);
    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    const allPatients = patients;
    patients = [];
    rerender(<QuickSearch onClose={vi.fn()} />);
    expect(screen.getAllByRole("option").at(-1)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    patients = allPatients;
  });

  it("tells loading apart from an empty workspace", () => {
    const saved = { pedigrees, patients };
    pedigrees = [];
    patients = [];
    isLoading = true;
    const { rerender } = render(<QuickSearch onClose={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    isLoading = false;
    rerender(<QuickSearch onClose={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("No pedigrees or patients yet.");
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "false");
    ({ pedigrees, patients } = saved);
  });
});

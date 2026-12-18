import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Pedigrees from "@/pages/pedigrees";

const patients = [
  { id: 1, first_name: "Zara", last_name: "Young" },
  { id: 2, first_name: "Adam", last_name: "Bell" },
] as Patient[];

const pedigrees = [
  { id: 10, title: "No one linked", patient_id: null },
  { id: 11, title: "Young family", patient_id: 1 },
  { id: 12, title: "Bell family", patient_id: 2 },
].map((p) => ({ ...p, node_count: 0, version_count: 0, updated_at: "2026-12-18T00:00:00Z" })) as PedigreeSummary[];

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListPedigrees: () => ({ data: pedigrees, isLoading: false }),
  useListPatients: () => ({ data: patients, isLoading: false }),
}));

const rowTitles = () => screen.getAllByTestId(/^row-pedigree-/).map((row) => row.getAttribute("data-testid"));

describe("Pedigrees page", () => {
  it("shows and sorts linked patients by name, with unlinked pedigrees last", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Pedigrees />
      </QueryClientProvider>,
    );

    expect(screen.getByPlaceholderText("Search pedigrees...")).toBeInTheDocument();
    expect(screen.getByTestId("row-pedigree-11")).toHaveTextContent("Zara Young");

    const patientHeader = screen.getByRole("button", { name: /^Patient/ });
    fireEvent.click(patientHeader);
    expect(rowTitles()).toEqual(["row-pedigree-12", "row-pedigree-11", "row-pedigree-10"]);
    fireEvent.click(patientHeader);
    expect(rowTitles()).toEqual(["row-pedigree-11", "row-pedigree-12", "row-pedigree-10"]);
  });
});

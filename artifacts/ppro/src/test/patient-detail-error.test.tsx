import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import PatientDetail from "@/pages/patient-detail";

const refetchPatient = vi.hoisted(() => vi.fn());

vi.mock("wouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("wouter")>()),
  useParams: () => ({ id: "7" }),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetPatient: () => ({ data: undefined, isLoading: false, isError: true, refetch: refetchPatient }),
  useListPedigrees: () => ({ data: [], isLoading: false, isError: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  useListProfiles: () => ({ data: [] }),
}));

describe("Patient detail error state", () => {
  it("shows a retry message instead of 'Patient not found' when the query fails", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PatientDetail />
      </QueryClientProvider>,
    );

    expect(screen.queryByText("Patient not found")).toBeNull();
    expect(screen.getByText("Could not load patient")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetchPatient).toHaveBeenCalled();
  });
});

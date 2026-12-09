import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import Patients from "@/pages/patients";
import PatientDetail from "@/pages/patient-detail";

const patient = {
  id: 7,
  first_name: "Ada",
  last_name: "Lovelace",
  date_of_birth: "1815-12-10",
  sex: "female",
  ethnicity: null,
};

vi.mock("wouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("wouter")>()),
  useParams: () => ({ id: "7" }),
  useSearch: () => "",
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListPatients: () => ({ data: [patient], isLoading: false, isError: false }),
  useCreatePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdatePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useGetPatient: () => ({ data: patient, isLoading: false, isError: false, refetch: vi.fn() }),
  useListPedigrees: () => ({ data: [], isLoading: false, isError: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  useListProfiles: () => ({ data: [] }),
}));

function renderPage(page: React.ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

// A <button> inside an <a> is invalid HTML and confuses keyboard and screen reader users.
function nestedButtonCount(container: HTMLElement): number {
  return container.querySelectorAll("a button").length;
}

describe("links do not contain buttons", () => {
  it("makes each patient's View control a single link", () => {
    const { container } = renderPage(<Patients />);
    expect(nestedButtonCount(container)).toBe(0);
    expect(screen.getByRole("link", { name: "View patient Ada Lovelace" })).toHaveAttribute("href", "/patients/7");
  });

  it("makes the Back to Patients control a single link", () => {
    const { container } = renderPage(<PatientDetail />);
    expect(nestedButtonCount(container)).toBe(0);
    expect(screen.getByRole("link", { name: /back to patients/i })).toHaveAttribute("href", "/patients");
  });
});

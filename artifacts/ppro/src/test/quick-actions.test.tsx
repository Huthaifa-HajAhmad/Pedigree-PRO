import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/pages/dashboard";
import Pedigrees from "@/pages/pedigrees";
import Patients from "@/pages/patients";

const searchState = vi.hoisted(() => ({ value: "" }));

vi.mock("wouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("wouter")>()),
  useSearch: () => searchState.value,
}));

vi.mock("@/hooks/use-pedigree-tabs", () => ({
  usePedigreeTabs: () => ({ openTab: vi.fn(), closeTab: vi.fn(), pruneStaleTabs: vi.fn() }),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetDashboardStats: () => ({ data: { total_patients: 0, total_pedigrees: 0, pedigrees_this_week: 0, total_profiles: 0 }, isLoading: false }),
  useGetRecentActivity: () => ({ data: [], isLoading: false, isError: false }),
  useListPedigrees: () => ({ data: [], isLoading: false, isError: false }),
  useListPatients: () => ({ data: [], isLoading: false, isError: false }),
  useListProfiles: () => ({ data: [] }),
  useCreatePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdatePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePatient: () => ({ mutate: vi.fn(), isPending: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  useClearActivity: () => ({ mutate: vi.fn() }),
}));

function renderWithQuery(ui: React.ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

describe("dashboard quick actions", () => {
  it("send each action to the page where it opens the thing its label names", () => {
    renderWithQuery(<Dashboard />);

    expect(screen.getByRole("link", { name: "New Pedigree" })).toHaveAttribute("href", "/pedigrees?action=new");
    expect(screen.getByRole("link", { name: "New Patient" })).toHaveAttribute("href", "/patients?action=new");
    expect(screen.getByRole("link", { name: "Import PED" })).toHaveAttribute("href", "/pedigrees?action=import");
  });
});

describe("pages open the dialog named by the quick action", () => {
  afterEach(() => {
    searchState.value = "";
  });

  it("opens the Create Pedigree form for action=new", () => {
    searchState.value = "action=new";
    renderWithQuery(<Pedigrees />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Create Pedigree");
  });

  it("opens the Import Pedigree dialog for action=import", () => {
    searchState.value = "action=import";
    renderWithQuery(<Pedigrees />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Import Pedigree");
  });

  it("opens the Register Patient form for action=new", () => {
    searchState.value = "action=new";
    renderWithQuery(<Patients />);
    expect(screen.getByRole("dialog")).toHaveTextContent("Register Patient");
  });

  it("opens nothing when no action is given", () => {
    renderWithQuery(<Pedigrees />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

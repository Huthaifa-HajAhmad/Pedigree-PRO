import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useListPedigrees } from "@workspace/api-client-react";
import Pedigrees from "@/pages/pedigrees";

const pruneStaleTabs = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/use-pedigree-tabs", () => ({
  usePedigreeTabs: () => ({ openTab: vi.fn(), closeTab: vi.fn(), pruneStaleTabs }),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListPedigrees: vi.fn(),
  useListPatients: () => ({ data: [] }),
  useListProfiles: () => ({ data: [] }),
  useDeletePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
}));

const ALL_PEDIGREES = [
  { id: 1, title: "Alpha family", patient_id: null, version_count: 1, updated_at: "2026-01-01T00:00:00Z" },
  { id: 2, title: "Beta family", patient_id: null, version_count: 1, updated_at: "2026-01-02T00:00:00Z" },
];

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Pedigrees />
    </QueryClientProvider>,
  );
}

describe("Pedigrees page tab pruning", () => {
  beforeEach(() => {
    pruneStaleTabs.mockClear();
    vi.mocked(useListPedigrees).mockImplementation(((params?: { search?: string }) => ({
      data: params?.search
        ? ALL_PEDIGREES.filter((p) => p.title.toLowerCase().includes(params.search!.toLowerCase()))
        : ALL_PEDIGREES,
      isLoading: false,
      isError: false,
    })) as unknown as typeof useListPedigrees);
  });

  it("never closes open tabs because a search hid some pedigrees", async () => {
    renderPage();
    await waitFor(() => expect(pruneStaleTabs).toHaveBeenCalled());

    fireEvent.change(screen.getByRole("searchbox", { name: "Search pedigrees..." }), { target: { value: "alpha" } });
    await waitFor(() =>
      expect(vi.mocked(useListPedigrees)).toHaveBeenCalledWith({ search: "alpha" }),
    );

    for (const [validIds] of pruneStaleTabs.mock.calls) {
      expect([...validIds].sort()).toEqual([1, 2]);
    }
  });
});

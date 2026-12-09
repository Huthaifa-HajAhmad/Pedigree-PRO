import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/pages/dashboard";

const clearActivityMutate = vi.hoisted(() => vi.fn());

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetDashboardStats: () => ({ data: { total_patients: 0, total_pedigrees: 0, pedigrees_this_week: 0, total_profiles: 1 }, isLoading: false }),
  useGetRecentActivity: () => ({
    data: [{ id: 1, subject: "Opened tree", action: "view", timestamp: "2026-01-01T00:00:00Z" }],
    isLoading: false,
    isError: false,
  }),
  useListPedigrees: () => ({ data: [], isLoading: false, isError: false }),
  useClearActivity: () => ({ mutate: clearActivityMutate }),
}));

describe("Dashboard clear activity confirmation", () => {
  afterEach(() => {
    clearActivityMutate.mockClear();
    vi.restoreAllMocks();
  });

  it("asks in the app before clearing, without the browser confirm()", () => {
    const nativeConfirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));

    expect(nativeConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("Clear all activity history?");
    expect(clearActivityMutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(clearActivityMutate).toHaveBeenCalledTimes(1);
  });
});

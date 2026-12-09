import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";

const profilesQuery = vi.hoisted(() => ({
  current: { data: undefined, isLoading: false, isError: false, refetch: vi.fn() } as Record<string, unknown>,
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListProfiles: () => profilesQuery.current,
}));

vi.mock("@/hooks/use-inactivity-autolock", () => ({
  useInactivityAutoLock: () => ({ isLocked: false, unlock: vi.fn() }),
}));

vi.mock("@/components/Onboarding", () => ({
  default: () => <div>Onboarding screen</div>,
}));

describe("App profile gate", () => {
  beforeEach(() => {
    profilesQuery.current = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
  });

  it("shows an error with Retry, not onboarding, when the profiles query fails", async () => {
    profilesQuery.current = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    render(<App />);

    expect(await screen.findByText("Could not load your profiles")).toBeInTheDocument();
    expect(screen.queryByText("Onboarding screen")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(profilesQuery.current.refetch).toHaveBeenCalled();
  });

  it("shows onboarding when the profiles list is confirmed empty", async () => {
    profilesQuery.current = { data: [], isLoading: false, isError: false, refetch: vi.fn() };
    render(<App />);

    expect(await screen.findByText("Onboarding screen")).toBeInTheDocument();
  });
});

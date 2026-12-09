import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";

const profilesQuery = vi.hoisted(() => ({
  current: { data: undefined, isLoading: false, isError: false, refetch: vi.fn() } as Record<string, unknown>,
}));
const startup = vi.hoisted(() => ({ initError: null as Error | null }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useListProfiles: () => profilesQuery.current,
  getBackendInitError: () => startup.initError,
}));

vi.mock("@/hooks/use-inactivity-autolock", () => ({
  useInactivityAutoLock: () => ({ isLocked: false, unlock: vi.fn() }),
}));

vi.mock("@/components/Onboarding", () => ({
  default: () => <div>Onboarding screen</div>,
}));

function startupError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe("App startup when the database cannot open", () => {
  beforeEach(() => {
    profilesQuery.current = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    startup.initError = null;
  });

  it("shows the recovery screen when the stored key cannot be read", async () => {
    startup.initError = startupError(
      "DatabaseKeyUnreadableError",
      "The database key cannot be read, but an encrypted database is stored.",
    );
    render(<App />);

    expect(await screen.findByText(/can't be read, so your saved data can't be opened/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start over" })).toBeInTheDocument();
    expect(screen.queryByText("Could not load your profiles")).toBeNull();
  });

  it("keeps the normal error screen for any other startup failure", async () => {
    startup.initError = startupError("Error", "Browser database engine failed to initialize.");
    render(<App />);

    expect(await screen.findByText("Could not load your profiles")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
  });
});

const desktopStartup = vi.hoisted(() => ({ error: null as { kind: "open_failed"; message: string } | null }));

vi.mock("@/lib/database-recovery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/database-recovery")>()),
  loadStartupError: async () => desktopStartup.error,
}));

describe("App startup when the desktop database file did not open", () => {
  beforeEach(() => {
    profilesQuery.current = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    startup.initError = null;
    desktopStartup.error = null;
  });

  it("shows the database recovery screen with the reason, not the profile error", async () => {
    desktopStartup.error = { kind: "open_failed", message: "Failed to open database." };
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Database could not be opened" })).toBeInTheDocument();
    expect(screen.getByText(/Failed to open database\./)).toBeInTheDocument();
    expect(screen.queryByText("Could not load your profiles")).not.toBeInTheDocument();
  });
});

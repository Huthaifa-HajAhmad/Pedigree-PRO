import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useKeyStorageFallback } from "@workspace/api-client-react";
import SettingsPage from "@/pages/settings";

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  detectApiMode: vi.fn(() => "tauri"),
  getSafetySnapshots: vi.fn(async () => []),
  useKeyStorageFallback: vi.fn(),
}));

function openSecurityTab() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Security & Encryption" }));
}

function mockFallback(data: boolean | undefined) {
  vi.mocked(useKeyStorageFallback).mockReturnValue({ data } as ReturnType<typeof useKeyStorageFallback>);
}

beforeEach(() => vi.mocked(useKeyStorageFallback).mockReset());

describe("database key storage warning", () => {
  it("warns when the desktop key is kept in a file instead of the OS keychain", () => {
    mockFallback(true);
    openSecurityTab();
    const warning = screen.getByRole("alert");
    expect(warning.textContent).toMatch(/keychain/i);
    expect(warning.textContent).toMatch(/file/i);
  });

  it("shows no warning when the key is in the OS keychain", () => {
    mockFallback(false);
    openSecurityTab();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

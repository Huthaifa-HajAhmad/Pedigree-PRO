import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { backupDatabase, detectApiMode, rotateEncryptionKey, useKeyStorageFallback } from "@workspace/api-client-react";
import SettingsPage from "@/pages/settings";

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  detectApiMode: vi.fn(() => "tauri"),
  getSafetySnapshots: vi.fn(async () => []),
  rotateEncryptionKey: vi.fn(async () => undefined),
  backupDatabase: vi.fn(async () => "C:/backups/data_backup.db"),
  useKeyStorageFallback: vi.fn(),
}));

function renderSecurityTab() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Security & Encryption" }));
}

/** Opens the Rotate Key confirmation and returns its confirm button. */
function openRotateConfirm() {
  fireEvent.click(screen.getByRole("button", { name: "Rotate Key" }));
  const dialog = screen.getByRole("dialog");
  return { dialog, confirm: screen.getAllByRole("button", { name: "Rotate Key" }).at(-1)! };
}

function useBuild(mode: "tauri" | "browser") {
  vi.mocked(detectApiMode).mockReturnValue(mode);
}

beforeEach(() => {
  vi.mocked(rotateEncryptionKey).mockReset().mockResolvedValue(undefined);
  vi.mocked(backupDatabase).mockClear();
  vi.mocked(useKeyStorageFallback).mockReturnValue({ data: false } as ReturnType<typeof useKeyStorageFallback>);
});

describe("rotate key confirmation, browser build", () => {
  beforeEach(() => useBuild("browser"));

  it("says plainly that backups made without a passphrase will no longer open", () => {
    renderSecurityTab();
    const { dialog } = openRotateConfirm();
    expect(dialog.textContent).toMatch(/backups? made without a passphrase[\s\S]*will no longer open/i);
  });

  it("says passphrase backups still open", () => {
    renderSecurityTab();
    const { dialog } = openRotateConfirm();
    expect(dialog.textContent).toMatch(/passphrase backups still open/i);
  });
});

describe("rotate key confirmation, desktop build", () => {
  beforeEach(() => useBuild("tauri"));

  it("does not claim the app's own backups break, since they are re-encrypted", () => {
    renderSecurityTab();
    const { dialog } = openRotateConfirm();
    expect(dialog.textContent).not.toMatch(/backups? (made|saved) without a passphrase/i);
    expect(dialog.textContent).toMatch(/backups? in the app's data folder[\s\S]*still open/i);
  });

  it("warns that a backup copied outside the app folder before rotating will not open", () => {
    renderSecurityTab();
    const { dialog } = openRotateConfirm();
    expect(dialog.textContent).toMatch(/copied (elsewhere|outside)[\s\S]*will no longer open/i);
  });
});

describe("create a new backup after rotating", () => {
  it("does not offer the backup action before a rotation has happened", () => {
    useBuild("tauri");
    renderSecurityTab();
    expect(screen.queryByRole("button", { name: "Create a new backup now" })).toBeNull();
  });

  it("offers it after a successful rotation and runs the desktop backup", async () => {
    useBuild("tauri");
    renderSecurityTab();
    const { confirm } = openRotateConfirm();
    fireEvent.click(confirm);

    const action = await screen.findByRole("button", { name: "Create a new backup now" });
    fireEvent.click(action);

    await waitFor(() => expect(backupDatabase).toHaveBeenCalledWith());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Create a new backup now" })).toBeNull());
  });

  it("opens the browser export flow, where the passphrase is optional", async () => {
    useBuild("browser");
    renderSecurityTab();
    const { confirm } = openRotateConfirm();
    fireEvent.click(confirm);

    fireEvent.click(await screen.findByRole("button", { name: "Create a new backup now" }));

    const dialog = await screen.findByRole("dialog", { name: /export/i });
    expect(dialog.textContent).toMatch(/passphrase/i);
    expect(backupDatabase).not.toHaveBeenCalled();
  });
});

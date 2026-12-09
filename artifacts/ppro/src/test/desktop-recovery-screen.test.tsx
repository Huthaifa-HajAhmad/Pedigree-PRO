import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DatabaseRecoveryScreen } from "@/components/recovery/DatabaseRecoveryScreen";
import { retryDatabaseOpen, startOverDatabase } from "@/lib/database-recovery";

const restoreDatabase = vi.hoisted(() => vi.fn());
const openFileDialog = vi.hoisted(() => vi.fn());

vi.mock("@/lib/database-recovery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/database-recovery")>()),
  retryDatabaseOpen: vi.fn(),
  startOverDatabase: vi.fn(),
}));
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  restoreDatabase,
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: openFileDialog }));

const QUARANTINE_DIR = "C:\\Users\\clinic\\AppData\\Roaming\\pedigree\\quarantine\\corrupt_20260101_000000";

const quarantinedError = {
  kind: "quarantined" as const,
  message: "Existing files have been safely quarantined.",
  quarantine_dir: QUARANTINE_DIR,
};

function renderDesktopScreen() {
  const onReload = vi.fn();
  render(<DatabaseRecoveryScreen onReload={onReload} startupError={quarantinedError} />);
  return { onReload };
}

const button = (name: string) => screen.getByRole("button", { name });

describe("desktop recovery screen when the database could not be opened", () => {
  beforeEach(() => {
    vi.mocked(retryDatabaseOpen).mockReset();
    vi.mocked(startOverDatabase).mockReset();
    restoreDatabase.mockReset();
    openFileDialog.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("says where the data was moved and that nothing has been deleted", () => {
    renderDesktopScreen();

    expect(screen.getByText(`Your data was moved to a safe folder: ${QUARANTINE_DIR}. Nothing has been deleted.`)).toBeInTheDocument();
  });

  it("start over opens an empty database without a confirmation dialog, then reloads", async () => {
    vi.mocked(startOverDatabase).mockResolvedValue(undefined);
    const { onReload } = renderDesktopScreen();

    fireEvent.click(button("Start over"));

    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(startOverDatabase).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("try again checks the database and reloads only when it opens", async () => {
    vi.mocked(retryDatabaseOpen).mockRejectedValue("Still unreadable.");
    const { onReload } = renderDesktopScreen();

    fireEvent.click(button("Try again"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Still unreadable.");
    expect(onReload).not.toHaveBeenCalled();
  });

  it("restores a chosen backup file with the existing restore command, then reloads", async () => {
    openFileDialog.mockResolvedValue("C:\\backups\\clinic.db");
    restoreDatabase.mockResolvedValue(undefined);
    const { onReload } = renderDesktopScreen();

    fireEvent.click(button("Restore from a backup"));
    fireEvent.click(button("Choose backup file"));
    fireEvent.click(await screen.findByRole("button", { name: "Restore this backup" }));

    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(restoreDatabase).toHaveBeenCalledWith("C:\\backups\\clinic.db");
  });
});

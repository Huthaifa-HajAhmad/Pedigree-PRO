import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DatabaseRecoveryScreen } from "@/components/recovery/DatabaseRecoveryScreen";
import { restoreFromBackupWithNewKey } from "@/lib/database-recovery";
import { secureDispose } from "@/lib/secure-disposal";

vi.mock("@/lib/database-recovery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/database-recovery")>()),
  restoreFromBackupWithNewKey: vi.fn(),
}));
vi.mock("@/lib/secure-disposal", () => ({ secureDispose: vi.fn() }));

function renderScreen() {
  const onReload = vi.fn();
  render(<DatabaseRecoveryScreen onReload={onReload} />);
  return { onReload };
}

const button = (name: string) => screen.getByRole("button", { name });

function chooseBackupFile(content: string) {
  const file = new File([content], "backup.json", { type: "application/json" });
  fireEvent.change(screen.getByLabelText("Backup file"), { target: { files: [file] } });
}

describe("DatabaseRecoveryScreen", () => {
  beforeEach(() => {
    vi.mocked(restoreFromBackupWithNewKey).mockReset();
    vi.mocked(secureDispose).mockReset();
  });

  it("says what happened and that nothing has been deleted", () => {
    renderScreen();

    expect(
      screen.getByText("This device's encryption key can't be read, so your saved data can't be opened."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nothing has been deleted\./)).toBeInTheDocument();
  });

  it("offers the three actions in order and starts focus on the first one", () => {
    renderScreen();

    expect(screen.getAllByRole("button").map((item) => item.textContent)).toEqual([
      "Try again",
      "Restore from a backup",
      "Start over",
    ]);
    expect(button("Try again")).toHaveFocus();
  });

  it("reloads the page when Try again is chosen", () => {
    const { onReload } = renderScreen();

    fireEvent.click(button("Try again"));

    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("restores from the chosen file and passphrase, then reloads", async () => {
    const { onReload } = renderScreen();
    vi.mocked(restoreFromBackupWithNewKey).mockResolvedValue(undefined);

    fireEvent.click(button("Restore from a backup"));
    expect(button("Restore from a backup")).toHaveAttribute("aria-expanded", "true");
    chooseBackupFile("backup-text");
    fireEvent.change(screen.getByLabelText("Backup passphrase"), { target: { value: "pw" } });
    await waitFor(() => expect(button("Restore backup")).toBeEnabled());
    fireEvent.click(button("Restore backup"));

    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(restoreFromBackupWithNewKey).toHaveBeenCalledWith("backup-text", "pw");
  });

  it("shows the reason and stays on the screen when the restore fails", async () => {
    const { onReload } = renderScreen();
    vi.mocked(restoreFromBackupWithNewKey).mockRejectedValue(new Error("Invalid backup file: wrong passphrase"));

    fireEvent.click(button("Restore from a backup"));
    chooseBackupFile("backup-text");
    fireEvent.change(screen.getByLabelText("Backup passphrase"), { target: { value: "bad" } });
    await waitFor(() => expect(button("Restore backup")).toBeEnabled());
    fireEvent.click(button("Restore backup"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid backup file: wrong passphrase");
    expect(onReload).not.toHaveBeenCalled();
  });

  it("asks for DELETE, says the data cannot be recovered, then erases and reloads", async () => {
    const { onReload } = renderScreen();
    vi.mocked(secureDispose).mockResolvedValue({ ok: true, failures: [] });

    fireEvent.click(button("Start over"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("cannot be recovered without a backup");
    const erase = screen.getByRole("button", { name: "Erase everything" });
    expect(erase).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/type delete to confirm/i), { target: { value: "DELETE" } });
    fireEvent.click(erase);

    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(secureDispose).toHaveBeenCalledTimes(1);
  });
});

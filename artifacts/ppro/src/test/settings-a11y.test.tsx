import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axe from "axe-core";
import { detectApiMode, getSafetySnapshots } from "@workspace/api-client-react";
import SettingsPage from "@/pages/settings";

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  detectApiMode: vi.fn(() => "browser"),
  getSafetySnapshots: vi.fn(async () => []),
  restoreSafetySnapshot: vi.fn(async () => {}),
  backupDatabase: vi.fn(async () => ""),
  restoreDatabase: vi.fn(async () => {}),
  rotateEncryptionKey: vi.fn(async () => {}),
}));

function renderSettings() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <SettingsPage />
    </QueryClientProvider>,
  );
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

beforeEach(() => {
  vi.mocked(detectApiMode).mockReturnValue("browser");
  vi.mocked(getSafetySnapshots).mockResolvedValue([]);
});

describe("Settings tabs", () => {
  it("exposes the four settings sections as a tab list with one selected tab", () => {
    renderSettings();
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(tab("Appearance").getAttribute("aria-selected")).toBe("true");
    expect(tab("Canvas").getAttribute("aria-selected")).toBe("false");
  });

  it("links the selected tab to the panel it controls", () => {
    renderSettings();
    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe(tab("Appearance").id);
    expect(tab("Appearance").getAttribute("aria-controls")).toBe(panel.id);
  });

  it("moves between tabs with the arrow, Home and End keys", () => {
    renderSettings();
    fireEvent.keyDown(tab("Appearance"), { key: "ArrowDown" });
    expect(tab("Canvas").getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab("Canvas"));
    fireEvent.keyDown(tab("Canvas"), { key: "End" });
    expect(tab("Security & Encryption").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tab("Security & Encryption"), { key: "ArrowDown" });
    expect(tab("Appearance").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tab("Appearance"), { key: "Home" });
    expect(tab("Appearance").getAttribute("aria-selected")).toBe("true");
  });

  it("has no axe violations on each section", async () => {
    const { container } = renderSettings();
    for (const name of ["Appearance", "Canvas", "Toolbar", "Security & Encryption"]) {
      fireEvent.click(tab(name));
      const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
      expect(results.violations).toEqual([]);
    }
  });
});

describe("Settings sliders", () => {
  it("gives each slider an accessible name", () => {
    renderSettings();
    fireEvent.click(tab("Canvas"));
    expect(screen.getByRole("slider", { name: /node size/i })).toBeTruthy();
    expect(screen.getByRole("slider", { name: /edge width/i })).toBeTruthy();
    fireEvent.click(tab("Toolbar"));
    expect(screen.getByRole("slider", { name: /toolbar height/i })).toBeTruthy();
  });
});

describe("Settings option buttons", () => {
  it("marks the selected font style with aria-pressed and a visible check mark", () => {
    renderSettings();
    fireEvent.click(tab("Canvas"));
    const bold = screen.getByRole("button", { name: "Bold" });
    expect(bold.getAttribute("aria-pressed")).toBe("true");
    expect(bold.querySelector(".lucide-check")).not.toBeNull();
    const uppercase = screen.getByRole("button", { name: "Uppercase" });
    expect(uppercase.getAttribute("aria-pressed")).toBe("false");
    expect(uppercase.querySelector(".lucide-check")).toBeNull();
  });

  it("marks the selected default position with aria-pressed", () => {
    renderSettings();
    fireEvent.click(tab("Canvas"));
    expect(screen.getByRole("button", { name: "Below" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Above" }).getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Settings form labels", () => {
  it("links the export passphrase label to its input", () => {
    renderSettings();
    fireEvent.click(tab("Security & Encryption"));
    fireEvent.click(screen.getByRole("button", { name: /export backup/i }));
    const input = screen.getByLabelText("Backup Passphrase (recommended)");
    expect(input.tagName).toBe("INPUT");
  });
});

describe("Recover Snapshot dialog wording", () => {
  async function openRecoverDialog() {
    vi.mocked(getSafetySnapshots).mockResolvedValue([
      { id: "pre_restore_1", created_at: "2026-01-01T10:00:00.000Z" },
    ]);
    renderSettings();
    fireEvent.click(tab("Security & Encryption"));
    fireEvent.click(await screen.findByRole("button", { name: /recover snapshot/i }));
    return screen.findByRole("dialog");
  }

  it("warns in browser mode that changes since the restore will be lost", async () => {
    const dialog = await openRecoverDialog();
    expect(within(dialog).getByText(/changes made since that restore will be lost/i)).toBeTruthy();
  });

  it("explains in desktop mode that the current database is saved first", async () => {
    vi.mocked(detectApiMode).mockReturnValue("tauri");
    const dialog = await openRecoverDialog();
    expect(within(dialog).getByText(/saved as a new safety snapshot first/i)).toBeTruthy();
    await waitFor(() => expect(within(dialog).queryByText(/will be lost/i)).toBeNull());
  });
});

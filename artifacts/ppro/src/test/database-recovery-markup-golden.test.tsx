import { fireEvent, render, cleanup } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseRecoveryScreen } from "@/components/recovery/DatabaseRecoveryScreen";

// Golden test: pins the markup of the recovery screen in browser and desktop mode, before and after the actions open.
// Only the markup is pinned here. Behaviour is covered by the recovery screen tests.

vi.mock("@/lib/database-recovery", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/database-recovery")>()),
  restoreFromBackupWithNewKey: vi.fn(),
}));
vi.mock("@/lib/secure-disposal", () => ({ secureDispose: vi.fn() }));

afterEach(() => cleanup());

function markupOf(element: ReactElement): string {
  const { container } = render(element);
  const html = container.innerHTML;
  cleanup();
  return html;
}

describe("DatabaseRecoveryScreen: golden markup", () => {
  it("pins the browser-mode screen and its restore panel", () => {
    const { container } = render(<DatabaseRecoveryScreen onReload={vi.fn()} />);
    const initial = container.innerHTML;
    const restoreButton = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("Restore from a backup"))!;
    fireEvent.click(restoreButton);
    const withRestorePanel = container.innerHTML;
    cleanup();
    expect(JSON.stringify({ initial, withRestorePanel }, null, 1)).toMatchFileSnapshot("./fixtures/database-recovery-browser-markup-golden.json");
  });

  it("pins the desktop screen for each startup failure kind", () => {
    const variants = {
      "quarantined with folder": { kind: "quarantined", message: "moved", quarantine_dir: "C:/safe" },
      "quarantined without folder": { kind: "failed", message: "file locked", quarantine_dir: undefined },
      "generic failure": { kind: "failed", message: "bad header", quarantine_dir: undefined },
    } as const;
    const markup = Object.fromEntries(Object.entries(variants).map(([name, startupError]) => [
      name,
      markupOf(<DatabaseRecoveryScreen onReload={vi.fn()} startupError={startupError as never} />),
    ]));
    expect(JSON.stringify(markup, null, 1)).toMatchFileSnapshot("./fixtures/database-recovery-desktop-markup-golden.json");
  });
});

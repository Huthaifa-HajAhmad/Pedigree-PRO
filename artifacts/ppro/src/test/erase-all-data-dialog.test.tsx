import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EraseAllDataDialog } from "@/components/shared/EraseAllDataDialog";
import { secureDispose } from "@/lib/secure-disposal";

const toastMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/secure-disposal", () => ({ secureDispose: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast: toastMock, useToast: () => ({ toast: toastMock }) }));

function renderDialog(onErased = vi.fn()) {
  render(<EraseAllDataDialog open onOpenChange={vi.fn()} onErased={onErased} />);
  return { onErased };
}

const eraseButton = () => screen.getByRole("button", { name: "Erase everything" });

function typeConfirmation(value: string) {
  fireEvent.change(screen.getByLabelText(/type delete to confirm/i), { target: { value } });
}

describe("EraseAllDataDialog", () => {
  beforeEach(() => {
    vi.mocked(secureDispose).mockReset();
  });

  afterEach(() => {
    toastMock.mockClear();
    vi.restoreAllMocks();
  });

  it("keeps the erase button disabled until DELETE is typed exactly", () => {
    renderDialog();
    expect(eraseButton()).toBeDisabled();

    typeConfirmation("delete");
    expect(eraseButton()).toBeDisabled();

    typeConfirmation("DELETE ");
    expect(eraseButton()).toBeDisabled();

    typeConfirmation("DELETE");
    expect(eraseButton()).toBeEnabled();
  });

  it("erases in the app without the browser's confirm, prompt or alert dialogs", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const prompt = vi.spyOn(window, "prompt").mockReturnValue("DELETE");
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.mocked(secureDispose).mockResolvedValue({ ok: true, failures: [] });
    const { onErased } = renderDialog();

    typeConfirmation("DELETE");
    fireEvent.click(eraseButton());

    await waitFor(() => expect(onErased).toHaveBeenCalledTimes(1));
    expect(confirm).not.toHaveBeenCalled();
    expect(prompt).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it("reports partial erasure in a toast and does not report success", async () => {
    vi.mocked(secureDispose).mockResolvedValue({
      ok: false,
      failures: ['IndexedDB "pedigree-pro-db" (deletion blocked by an open connection)'],
    });
    const { onErased } = renderDialog();

    typeConfirmation("DELETE");
    fireEvent.click(eraseButton());

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "destructive",
          description: expect.stringContaining("pedigree-pro-db"),
        }),
      ),
    );
    expect(onErased).not.toHaveBeenCalled();
    expect(eraseButton()).toBeEnabled();
  });
});

import { describe, it, expect, vi } from "vitest";
import { renderHook, render, screen, fireEvent } from "@testing-library/react";
import { usePedigreeKeyboard, type UsePedigreeKeyboardParams } from "@/hooks/use-pedigree-keyboard";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FeatureTourModal } from "@/components/FeatureTourModal";
import { makeKeyboardParams as makeParams } from "@/test/pedigree-keyboard-fixtures";

function renderKeyboard(params: UsePedigreeKeyboardParams) {
  renderHook(() => usePedigreeKeyboard(params));
}

describe("canvas shortcuts with no modal open", () => {
  it("deletes the selection on Backspace", () => {
    const params = makeParams();
    renderKeyboard(params);

    fireEvent.keyDown(window, { key: "Backspace" });

    expect(params.deleteSelected).toHaveBeenCalledTimes(1);
  });

  it("keeps working while a non-modal role=menu is open", () => {
    const params = makeParams();
    renderKeyboard(params);
    render(<div role="menu"><button type="button" role="menuitem">Add child</button></div>);

    fireEvent.keyDown(screen.getByRole("menuitem"), { key: "Backspace" });

    expect(params.deleteSelected).toHaveBeenCalledTimes(1);
  });
});

describe("canvas shortcuts while a modal dialog is open", () => {
  it("ignores Backspace when focus is on a Radix dialog button", () => {
    const params = makeParams();
    renderKeyboard(params);
    render(
      <Dialog open onOpenChange={() => {}}>
        <DialogContent>
          <DialogTitle>Confirm</DialogTitle>
          <button type="button">Cancel</button>
        </DialogContent>
      </Dialog>,
    );

    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();
    fireEvent.keyDown(cancel, { key: "Backspace" });

    expect(params.deleteSelected).not.toHaveBeenCalled();
  });

  it("ignores the M/F/U add-node shortcuts while the dialog is open", () => {
    const params = makeParams();
    renderKeyboard(params);
    render(
      <Dialog open onOpenChange={() => {}}>
        <DialogContent>
          <DialogTitle>Confirm</DialogTitle>
          <button type="button">Cancel</button>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.keyDown(screen.getByRole("button", { name: "Cancel" }), { key: "m" });

    expect(params.addNode).not.toHaveBeenCalled();
  });

  it("ignores Backspace while the feature tour is open", () => {
    const params = makeParams();
    renderKeyboard(params);
    render(<FeatureTourModal open onClose={() => {}} />);

    const skip = screen.getByRole("button", { name: "Skip Tour" });
    skip.focus();
    fireEvent.keyDown(skip, { key: "Backspace" });

    expect(params.deleteSelected).not.toHaveBeenCalled();
  });

  it("still lets Escape reach the dialog so it can close", () => {
    const params = makeParams();
    const onOpenChange = vi.fn();
    renderKeyboard(params);
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Confirm</DialogTitle>
          <button type="button">Cancel</button>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.keyDown(screen.getByRole("button", { name: "Cancel" }), { key: "Escape" });

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(params.setSelectedIds).not.toHaveBeenCalled();
  });

  it("works again once the dialog has closed", () => {
    const params = makeParams();
    renderKeyboard(params);
    render(
      <Dialog open={false} onOpenChange={() => {}}>
        <DialogContent>
          <DialogTitle>Confirm</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.keyDown(window, { key: "Backspace" });

    expect(params.deleteSelected).toHaveBeenCalledTimes(1);
  });
});

describe("feature tour keybind copy", () => {
  it("names the symbol each key places, not family roles", () => {
    render(<FeatureTourModal open onClose={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Next Step" }));

    const copy = document.body.textContent ?? "";
    expect(copy).toContain("M (Male)");
    expect(copy).toContain("F (Female)");
    expect(copy).toContain("U (Unknown sex)");
    expect(copy).toContain("S (Spontaneous Abortion)");
    expect(copy).not.toContain("Mother");
    expect(copy).not.toContain("Father");
    expect(copy).not.toContain("(Partner)");
  });
});

describe("canvas shortcuts behind the privacy lock", () => {
  it("ignores Backspace while the inactivity lock screen is shown", async () => {
    const { AutoLockModal } = await import("@/components/shared/AutoLockModal");
    const params = makeParams();
    renderKeyboard(params);
    render(<AutoLockModal isOpen onUnlock={vi.fn()} />);

    fireEvent.keyDown(window, { key: "Backspace" });

    expect(screen.getByRole("alertdialog", { name: "Workstation Privacy Lock" })).toBeTruthy();
    expect(params.deleteSelected).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, vi } from "vitest";
import { pressKey, renderKeyboard } from "@/test/pedigree-keyboard-driver";
import { makeKeyboardParams, makeNode } from "@/test/pedigree-keyboard-fixtures";

describe("Escape key", () => {
  it("Escape clears the selection, link mode, link source and annotation selection", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "Escape" })).toBe(false);
    expect(vi.mocked(params.setSelectedIds).mock.lastCall?.[0]).toEqual(new Set());
    expect(params.setLinkMode).toHaveBeenCalledWith(null);
    expect(params.setLinkSource).toHaveBeenCalledWith(null);
    expect(params.setSelectedAnnotationId).toHaveBeenCalledWith(null);
  });

  it("Escape closes the search box first and leaves the selection alone", () => {
    const params = { ...makeKeyboardParams(), showSearch: true };
    renderKeyboard(params);
    pressKey({ key: "Escape" });
    expect(params.setShowSearch).toHaveBeenCalledWith(false);
    expect(params.setSearchQuery).toHaveBeenCalledWith("");
    expect(params.setSelectedIds).not.toHaveBeenCalled();
  });

  it("Escape leaves twin-select mode before clearing the selection", () => {
    const params = { ...makeKeyboardParams(), twinSelectMode: true };
    renderKeyboard(params);
    pressKey({ key: "Escape" });
    expect(params.setTwinSelectMode).toHaveBeenCalledWith(false);
    expect(params.clearTwinCandidates).toHaveBeenCalledTimes(1);
    expect(params.setSelectedIds).not.toHaveBeenCalled();
  });
});

describe("Delete and Backspace keys", () => {
  it("Delete removes the selected annotation when one is chosen", () => {
    const params = {
      ...makeKeyboardParams(),
      selectedAnnotationId: "ann1",
      deleteAnnotation: vi.fn(),
    };
    renderKeyboard(params);
    expect(pressKey({ key: "Delete" })).toBe(true);
    expect(params.deleteAnnotation).toHaveBeenCalledWith("ann1");
    expect(params.deleteSelected).not.toHaveBeenCalled();
  });

  it("Backspace falls back to deleting the selection when no annotation handler exists", () => {
    const params = { ...makeKeyboardParams(), selectedAnnotationId: "ann1", deleteAnnotation: null };
    renderKeyboard(params);
    expect(pressKey({ key: "Backspace" })).toBe(true);
    expect(params.deleteSelected).toHaveBeenCalledTimes(1);
  });
});

describe("arrow keys and digits", () => {
  it.each(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const)("%s moves the selection", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key })).toBe(true);
    expect(params.navigateArrow).toHaveBeenCalledWith(key);
  });

  it("a digit sets the selected person's inside text", () => {
    const params = { ...makeKeyboardParams(), selectedNode: makeNode("a", "male") };
    renderKeyboard(params);
    expect(pressKey({ key: "5" })).toBe(true);
    expect(params.updateSelectedNode).toHaveBeenCalledWith({ insideText: "5" });
  });

  it("a digit with nothing selected does nothing", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "5" })).toBe(false);
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
  });

  it("a digit still sets inside text while Alt is held", () => {
    const params = { ...makeKeyboardParams(), selectedNode: makeNode("a", "male") };
    renderKeyboard(params);
    pressKey({ key: "2", altKey: true });
    expect(params.updateSelectedNode).toHaveBeenCalledWith({ insideText: "2" });
  });

  it("a digit from the numpad is treated as a zoom/fit key, not inside text", () => {
    const params = { ...makeKeyboardParams(), selectedNode: makeNode("a", "male") };
    renderKeyboard(params);
    pressKey({ key: "5", code: "Numpad5" });
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
    expect(params.fitToScreen).toHaveBeenCalledTimes(1);
  });
});

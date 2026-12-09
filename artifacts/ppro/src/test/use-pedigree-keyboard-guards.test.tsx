import { describe, it, expect, vi, afterEach } from "vitest";
import { pressKey, renderKeyboard } from "@/test/pedigree-keyboard-driver";
import { makeKeyboardParams, makeNode } from "@/test/pedigree-keyboard-fixtures";

describe("focus guards: typing in a field", () => {
  it.each(["input", "textarea", "select"])("ignores keys pressed on a %s", (tag) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    const field = document.createElement(tag);
    document.body.appendChild(field);
    expect(pressKey({ key: "Backspace" }, field)).toBe(false);
    expect(params.deleteSelected).not.toHaveBeenCalled();
    field.remove();
  });

  it.each(["input", "textarea", "select"])("ignores keys when a %s has focus, even if the event fires on window", (tag) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    const field = document.createElement(tag);
    document.body.appendChild(field);
    field.focus();
    expect(pressKey({ key: "m" })).toBe(false);
    expect(params.addNode).not.toHaveBeenCalled();
    field.remove();
  });
});

describe("focus guards: editable text and open dialogs", () => {
  it("ignores keys when a contenteditable element has focus", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    const editor = document.createElement("div");
    editor.tabIndex = 0;
    Object.defineProperty(editor, "isContentEditable", { value: true });
    document.body.appendChild(editor);
    editor.focus();
    pressKey({ key: "Backspace" });
    expect(params.deleteSelected).not.toHaveBeenCalled();
    editor.remove();
  });

  it("ignores Ctrl shortcuts while a modal dialog is open", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    expect(pressKey({ key: "z", ctrlKey: true })).toBe(false);
    expect(pressKey({ code: "Space", key: " " })).toBe(false);
    expect(params.undo).not.toHaveBeenCalled();
    expect(params.spaceHeldRef.current).toBe(false);
    dialog.remove();
  });
});

const preview = () => ({ ...makeKeyboardParams(), isPreviewMode: true });

describe("preview mode: keys that still work", () => {
  it.each(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const)("%s still moves the view", (key) => {
    const params = preview();
    renderKeyboard(params);
    expect(pressKey({ key })).toBe(true);
    expect(params.navigateArrow).toHaveBeenCalledWith(key);
  });

  it("Space still holds for panning", () => {
    const params = preview();
    renderKeyboard(params);
    pressKey({ code: "Space", key: " " });
    expect(params.spaceHeldRef.current).toBe(true);
  });

  it("Escape still clears the selection", () => {
    const params = preview();
    renderKeyboard(params);
    pressKey({ key: "Escape" });
    expect(params.setSelectedIds).toHaveBeenCalledTimes(1);
  });

  it("zoom, search and numpad keys still work", () => {
    const params = preview();
    renderKeyboard(params);
    pressKey({ key: "=", ctrlKey: true });
    expect(params.setViewBox).toHaveBeenCalledTimes(1);
    pressKey({ key: "f", ctrlKey: true });
    expect(params.setShowSearch).toHaveBeenCalledWith(true);
    pressKey({ code: "Numpad5", key: "5" });
    expect(params.fitToScreen).toHaveBeenCalledTimes(1);
  });
});

describe("preview mode: editing keys are blocked", () => {
  it.each([
    ["Delete", {}],
    ["Backspace", {}],
    ["z", { ctrlKey: true }],
    ["y", { metaKey: true }],
    ["c", {}],
    ["C", {}],
    ["r", {}],
    ["m", {}],
    ["F", {}],
    ["u", {}],
    ["p", {}],
    ["k", {}],
    ["s", {}],
    ["L", {}],
    ["g", {}],
    ["b", {}],
  ])("blocks editing key %s %j", (key, extra) => {
    const params = preview();
    renderKeyboard(params);
    expect(pressKey({ key, ...extra })).toBe(true);
    expect(params.deleteSelected).not.toHaveBeenCalled();
    expect(params.undo).not.toHaveBeenCalled();
    expect(params.addNode).not.toHaveBeenCalled();
    expect(params.addContextNode).not.toHaveBeenCalled();
    expect(params.setLinkMode).not.toHaveBeenCalled();
  });
});

describe("preview mode: copy, paste and digits", () => {
  it("blocks Ctrl+C from copying", () => {
    const params = { ...preview(), copySelectedNodes: vi.fn() };
    renderKeyboard(params);
    expect(pressKey({ key: "c", ctrlKey: true })).toBe(true);
    expect(params.copySelectedNodes).not.toHaveBeenCalled();
  });

  it("lets Ctrl+V through without pasting or preventing the default", () => {
    const params = { ...preview(), pasteNodes: vi.fn() };
    renderKeyboard(params);
    expect(pressKey({ key: "v", ctrlKey: true })).toBe(false);
    expect(params.pasteNodes).not.toHaveBeenCalled();
  });

  it("does not set inside text from a digit, and leaves other keys alone", () => {
    const params = { ...preview(), selectedNode: makeNode("a", "male") };
    renderKeyboard(params);
    expect(pressKey({ key: "5" })).toBe(false);
    expect(pressKey({ key: "x" })).toBe(false);
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
  });
});

describe("lifecycle and delayed search focus", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs shortcuts only while the listener is mounted", () => {
    const params = makeKeyboardParams();
    const { unmount } = renderKeyboard(params);
    unmount();
    pressKey({ key: "Backspace" });
    expect(params.deleteSelected).not.toHaveBeenCalled();
  });

  it("focuses the search box 30 ms after Ctrl+F", () => {
    vi.useFakeTimers();
    const input = document.createElement("input");
    document.body.appendChild(input);
    const focus = vi.spyOn(input, "focus");
    const params = { ...makeKeyboardParams(), searchInputRef: { current: input } };
    renderKeyboard(params);

    pressKey({ key: "f", ctrlKey: true });
    expect(focus).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30);
    expect(focus).toHaveBeenCalledTimes(1);
    input.remove();
  });

  it("cancels a pending search focus when the canvas unmounts", () => {
    vi.useFakeTimers();
    const input = document.createElement("input");
    document.body.appendChild(input);
    const focus = vi.spyOn(input, "focus");
    const params = { ...makeKeyboardParams(), searchInputRef: { current: input } };
    const { unmount } = renderKeyboard(params);

    pressKey({ key: "f", ctrlKey: true });
    unmount();
    vi.advanceTimersByTime(30);
    expect(focus).not.toHaveBeenCalled();
    input.remove();
  });
});

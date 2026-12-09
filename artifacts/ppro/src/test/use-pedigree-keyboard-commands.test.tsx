import { fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { pressKey, renderKeyboard, viewAfter } from "@/test/pedigree-keyboard-driver";
import { makeKeyboardParams } from "@/test/pedigree-keyboard-fixtures";

describe("Ctrl and Meta clipboard and history shortcuts", () => {
  it.each([
    ["c", "copySelectedNodes"],
    ["C", "copySelectedNodes"],
    ["v", "pasteNodes"],
  ] as const)("Ctrl+%s calls %s and prevents the default", (key, handler) => {
    const params = { ...makeKeyboardParams(), copySelectedNodes: vi.fn(), pasteNodes: vi.fn() };
    renderKeyboard(params);
    expect(pressKey({ key, ctrlKey: true })).toBe(true);
    expect(params[handler]).toHaveBeenCalledTimes(1);
  });

  it("Ctrl+C does not throw when copy is not provided, and still prevents the default", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "c", ctrlKey: true })).toBe(true);
  });

  it("Meta (Cmd) works the same as Ctrl", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "z", metaKey: true })).toBe(true);
    expect(params.undo).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ key: "z", ctrlKey: true }, "undo"],
    [{ key: "Z", ctrlKey: true, shiftKey: true }, "redo"],
    [{ key: "z", ctrlKey: true, shiftKey: true }, "redo"],
    [{ key: "y", ctrlKey: true }, "redo"],
  ] as const)("%j runs %s", (init, action) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey(init);
    expect(params[action]).toHaveBeenCalledTimes(1);
  });
});

describe("Ctrl and Meta zoom, fit and search shortcuts", () => {
  it.each([
    ["=", 0.85],
    ["+", 0.85],
    ["-", 1.18],
    ["_", 1.18],
  ])("Ctrl+%s changes zoom by the same factor as the plain key", (key, factor) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key, ctrlKey: true })).toBe(true);
    expect(viewAfter(params, { x: 0, y: 0, zoom: 1 }).zoom).toBeCloseTo(factor);
  });

  it("Ctrl+0 fits the pedigree to the screen", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key: "0", ctrlKey: true });
    expect(params.fitToScreen).toHaveBeenCalledTimes(1);
  });

  it("Ctrl+F opens search and marks the event handled", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "f", ctrlKey: true })).toBe(true);
    expect(params.setShowSearch).toHaveBeenCalledWith(true);
  });
});

describe("Ctrl and Meta keys that are not commands", () => {
  it("Ctrl+key pairs with no command are ignored and not prevented", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "x", ctrlKey: true })).toBe(false);
    expect(params.addNode).not.toHaveBeenCalled();
    expect(params.addContextNode).not.toHaveBeenCalled();
  });

  it("Ctrl+Delete is not a delete shortcut", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "Delete", ctrlKey: true })).toBe(false);
    expect(params.deleteSelected).not.toHaveBeenCalled();
  });

  it("Ctrl+letter does not run the plain letter shortcut", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key: "m", ctrlKey: true });
    expect(params.addNode).not.toHaveBeenCalled();
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
  });
});

describe("Space bar hold", () => {
  it("holding Space marks it held and prevents the default", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ code: "Space", key: " " })).toBe(true);
    expect(params.spaceHeldRef.current).toBe(true);
    expect(params.setSpaceHeld).toHaveBeenCalledWith(true);
  });

  it("Ctrl+Space still counts as holding Space", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ code: "Space", key: " ", ctrlKey: true });
    expect(params.spaceHeldRef.current).toBe(true);
  });

  it("releasing Space clears the held flag", () => {
    const params = makeKeyboardParams();
    params.spaceHeldRef.current = true;
    renderKeyboard(params);
    fireEvent.keyUp(window, { code: "Space", key: " " });
    expect(params.spaceHeldRef.current).toBe(false);
    expect(params.setSpaceHeld).toHaveBeenCalledWith(false);
  });

  it("releasing another key does not touch the Space flag", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    fireEvent.keyUp(window, { code: "KeyA", key: "a" });
    expect(params.setSpaceHeld).not.toHaveBeenCalled();
  });
});

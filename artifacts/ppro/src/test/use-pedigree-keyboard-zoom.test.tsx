import { describe, it, expect } from "vitest";
import { pressKey, renderKeyboard, viewAfter } from "@/test/pedigree-keyboard-driver";
import { makeKeyboardParams } from "@/test/pedigree-keyboard-fixtures";

describe("zoom, fit and numpad zoom keys", () => {
  it.each([
    ["Numpad0", {}],
    ["Numpad5", {}],
    ["Numpad0", { ctrlKey: true, key: "0" }],
  ])("%s fits the pedigree to the screen", (code, extra) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ code, key: "0", ...extra });
    expect(params.fitToScreen).toHaveBeenCalled();
    expect(params.setViewBox).not.toHaveBeenCalled();
  });

  it.each([
    ["NumpadAdd", "", 0.85],
    ["Equal", "=", 0.85],
    ["NumpadSubtract", "-", 1.18],
    ["Minus", "-", 1.18],
    ["Minus", "_", 1.18],
    ["NumpadMultiply", "*", 0.6],
    ["NumpadDivide", "/", 1.67],
  ])("code %s (key %s) changes zoom by the matching factor %s", (code, key, factor) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ code, key })).toBe(true);
    expect(viewAfter(params, { x: 0, y: 0, zoom: 1 }).zoom).toBeCloseTo(factor);
  });

  it("Equal with Shift is not a zoom key", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ code: "Equal", key: "+", shiftKey: true })).toBe(false);
    expect(params.setViewBox).not.toHaveBeenCalled();
  });

  it("zoom in stops at 0.25 and zoom out stops at 4", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ code: "NumpadMultiply", key: "*" });
    expect(viewAfter(params, { x: 0, y: 0, zoom: 0.3 }).zoom).toBe(0.25);
    pressKey({ code: "NumpadDivide", key: "/" });
    expect(viewAfter(params, { x: 0, y: 0, zoom: 3 }).zoom).toBe(4);
    pressKey({ code: "NumpadAdd", key: "" });
    expect(viewAfter(params, { x: 0, y: 0, zoom: 0.25 }).zoom).toBe(0.25);
  });
});

describe("pan keys on the numpad", () => {
  it.each([
    ["Numpad8", 0, -1],
    ["Numpad2", 0, 1],
    ["Numpad4", -1, 0],
    ["Numpad6", 1, 0],
    ["Numpad7", -1, -1],
    ["Numpad9", 1, -1],
    ["Numpad1", -1, 1],
    ["Numpad3", 1, 1],
  ])("%s pans the view by 12%% of the canvas width", (code, dx, dy) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ code, key: "" });
    const pan = 1000 * 0.12;
    expect(viewAfter(params, { x: 0, y: 0, zoom: 1 })).toEqual({ x: dx * pan, y: dy * pan, zoom: 1 });
  });

  it("an unmapped numpad key is blocked but leaves the view unchanged", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ code: "NumpadDecimal", key: "." })).toBe(true);
    const view = { x: 5, y: 6, zoom: 1 };
    expect(viewAfter(params, view)).toBe(view);
  });

  it("numpad keys still work while Alt is held", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ code: "Numpad8", key: "", altKey: true });
    expect(viewAfter(params, { x: 0, y: 0, zoom: 1 }).y).toBeLessThan(0);
  });

  it("Alt+Equal still zooms, because the zoom check runs before the Alt guard", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ code: "Equal", key: "=", altKey: true })).toBe(true);
    expect(params.setViewBox).toHaveBeenCalledTimes(1);
  });
});

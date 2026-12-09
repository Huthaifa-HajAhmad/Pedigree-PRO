import { describe, it, expect, vi } from "vitest";
import { linkModeAfter, pressKey, renderKeyboard } from "@/test/pedigree-keyboard-driver";
import { makeKeyboardParams, makeNode } from "@/test/pedigree-keyboard-fixtures";

describe("layout and partner letter keys", () => {
  it.each(["l", "L"])("%s runs auto-layout on the whole pedigree", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.runAutoLayout).toHaveBeenCalledWith(true, true);
  });

  it.each(["r", "R"])("%s adds a partner", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addContextNode).toHaveBeenCalledWith("partner");
  });

  it.each(["b", "B"])("%s adds a sibling", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addContextNode).toHaveBeenCalledWith("sibling");
  });

  it.each(["p", "P"])("%s adds a pregnancy even when a person is selected", (key) => {
    const params = { ...makeKeyboardParams(), selectedNode: makeNode("a", "male") };
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addNode).toHaveBeenCalledWith("pregnancy");
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
  });

  it.each(["s", "S"])("%s adds a stillbirth/spontaneous abortion symbol", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addNode).toHaveBeenCalledWith("sab");
  });
});

describe("child letter key", () => {
  it.each(["c", "C"])("%s adds a child when nothing couple-like is selected", (key) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addContextNode).toHaveBeenCalledWith("child");
    expect(params.createCoupleAndChild).not.toHaveBeenCalled();
  });

  it("C with a male and a female selected creates a couple and a child", () => {
    const params = {
      ...makeKeyboardParams(),
      selectedIds: new Set(["f1", "m1"]),
      canvasNodes: [makeNode("f1", "female"), makeNode("m1", "male")],
    };
    renderKeyboard(params);
    pressKey({ key: "c" });
    expect(params.createCoupleAndChild).toHaveBeenCalledWith("m1", "f1");
    expect(params.addContextNode).not.toHaveBeenCalled();
  });

  it("C with two people of the same sex adds a child instead", () => {
    const params = {
      ...makeKeyboardParams(),
      selectedIds: new Set(["m1", "m2"]),
      canvasNodes: [makeNode("m1", "male"), makeNode("m2", "male")],
    };
    renderKeyboard(params);
    pressKey({ key: "c" });
    expect(params.createCoupleAndChild).not.toHaveBeenCalled();
    expect(params.addContextNode).toHaveBeenCalledWith("child");
  });
});

describe("child letter key with an unusable selection", () => {
  it("C with a selected id missing from the canvas adds a child instead", () => {
    const params = {
      ...makeKeyboardParams(),
      selectedIds: new Set(["f1", "gone"]),
      canvasNodes: [makeNode("f1", "female")],
    };
    renderKeyboard(params);
    pressKey({ key: "c" });
    expect(params.createCoupleAndChild).not.toHaveBeenCalled();
    expect(params.addContextNode).toHaveBeenCalledWith("child");
  });

  it("C with a pregnancy and a male selected adds a child instead", () => {
    const params = {
      ...makeKeyboardParams(),
      selectedIds: new Set(["p1", "m1"]),
      canvasNodes: [makeNode("p1", "pregnancy"), makeNode("m1", "male")],
    };
    renderKeyboard(params);
    pressKey({ key: "C" });
    expect(params.createCoupleAndChild).not.toHaveBeenCalled();
    expect(params.addContextNode).toHaveBeenCalledWith("child");
  });
});

describe("sex letter keys", () => {
  it.each([
    ["m", "male"],
    ["f", "female"],
    ["u", "unknown"],
  ] as const)("%s adds a new %s person when none is selected", (key, type) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key });
    expect(params.addNode).toHaveBeenCalledWith(type);
    expect(params.updateSelectedNode).not.toHaveBeenCalled();
  });

  it.each([
    ["M", "male"],
    ["F", "female"],
    ["U", "unknown"],
  ] as const)("%s changes the selected person's sex/type to %s", (key, type) => {
    const params = { ...makeKeyboardParams(), selectedNode: makeNode("a", "unknown") };
    renderKeyboard(params);
    pressKey({ key });
    expect(params.updateSelectedNode).toHaveBeenCalledWith({ type });
    expect(params.addNode).not.toHaveBeenCalled();
  });
});

describe("link letter keys", () => {
  it("k with two people selected creates a couple edge and clears the selection", () => {
    const params = { ...makeKeyboardParams(), selectedIds: new Set(["a", "b"]) };
    renderKeyboard(params);
    pressKey({ key: "k" });
    expect(params.createCoupleEdge).toHaveBeenCalledWith("a", "b");
    expect(params.setSelectedIds).toHaveBeenCalledWith(expect.any(Set));
    expect(vi.mocked(params.setSelectedIds).mock.lastCall?.[0]).toEqual(new Set());
    expect(params.setLinkMode).not.toHaveBeenCalled();
  });

  it.each([
    [null, "couple"],
    ["couple", null],
    ["consanguinity", "couple"],
  ] as const)("k toggles couple link mode: %s -> %s", (before, after) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key: "K" });
    expect(linkModeAfter(params, before)).toBe(after);
    expect(params.setLinkSource).toHaveBeenCalledWith(null);
  });

  it.each([
    [null, "consanguinity"],
    ["consanguinity", null],
    ["couple", "consanguinity"],
  ] as const)("g toggles consanguinity link mode: %s -> %s", (before, after) => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    pressKey({ key: "g" });
    expect(linkModeAfter(params, before)).toBe(after);
    expect(params.setLinkSource).toHaveBeenCalledWith(null);
  });
});

describe("letter keys with modifiers or no shortcut", () => {
  it("does not run letter shortcuts while Alt is held", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    const prevented = pressKey({ key: "m", altKey: true });
    expect(prevented).toBe(false);
    expect(params.addNode).not.toHaveBeenCalled();
    expect(params.runAutoLayout).not.toHaveBeenCalled();
  });

  it("ignores keys with no shortcut, without preventing the default", () => {
    const params = makeKeyboardParams();
    renderKeyboard(params);
    expect(pressKey({ key: "x" })).toBe(false);
    expect(pressKey({ key: "q" })).toBe(false);
    expect(params.addNode).not.toHaveBeenCalled();
    expect(params.addContextNode).not.toHaveBeenCalled();
  });
});

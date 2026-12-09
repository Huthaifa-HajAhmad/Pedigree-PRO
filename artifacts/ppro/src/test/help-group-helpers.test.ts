import { describe, it, expect } from "vitest";
import { searchHelp, tabsWithMatchesElsewhere } from "@/features/pedigree-editor/toolbar/groups/help/help-search";
import { findShortcut, testerStepFor } from "@/features/pedigree-editor/toolbar/groups/help/shortcut-tester";

const press = (key: string, mods: { ctrl?: boolean; alt?: boolean; shift?: boolean } = {}) => ({
  key,
  ctrlKey: !!mods.ctrl,
  altKey: !!mods.alt,
  shiftKey: !!mods.shift,
});

describe("testerStepFor", () => {
  it("reports a held modifier on its own, without a key", () => {
    expect(testerStepFor(press("Control", { ctrl: true }))).toEqual({ kind: "held", combo: "Ctrl" });
  });

  it("joins held modifiers in Ctrl, Alt, Shift order and uppercases single letters", () => {
    expect(testerStepFor(press("z", { ctrl: true }))).toEqual({ kind: "key", combo: "Ctrl+Z" });
    expect(testerStepFor(press("a", { ctrl: true, alt: true, shift: true }))).toEqual({ kind: "key", combo: "Ctrl+Alt+Shift+A" });
  });

  it("writes Delete as Del and the space bar as Space", () => {
    expect(testerStepFor(press("Delete"))).toEqual({ kind: "key", combo: "Del" });
    expect(testerStepFor(press(" "))).toEqual({ kind: "key", combo: "Space" });
  });

  it("treats Escape as a reset, whatever is held", () => {
    expect(testerStepFor(press("Escape", { ctrl: true }))).toEqual({ kind: "reset" });
  });
});

describe("findShortcut", () => {
  it("finds a shortcut row regardless of letter case", () => {
    expect(findShortcut("ctrl+z")?.desc).toBe("Undo");
    expect(findShortcut("M")?.desc).toBe("Male");
  });

  it("returns null when no shortcut is mapped to the combination", () => {
    expect(findShortcut("Ctrl+Q")).toBeNull();
  });
});

describe("searchHelp", () => {
  it("keeps only the shortcut rows that match the query", () => {
    const { shortcuts } = searchHelp("undo");
    expect(shortcuts).toHaveLength(1);
    expect(shortcuts[0]?.section).toBe("Edit");
    expect(shortcuts[0]?.rows).toEqual([{ key: "Ctrl+Z", desc: "Undo" }]);
  });

  it("matches a feature card by its shortcut label", () => {
    expect(searchHelp("ctrl+l").features.map((f) => f.title)).toEqual(["Auto-layout"]);
  });

  it("finds nothing for a term that appears nowhere", () => {
    const results = searchHelp("zzz-no-such-term");
    expect(results.features).toHaveLength(0);
    expect(results.shortcuts).toHaveLength(0);
    expect(results.tips).toHaveLength(0);
    expect(results.collaborate).toHaveLength(0);
    expect(results.manual).toHaveLength(0);
  });
});

describe("tabsWithMatchesElsewhere", () => {
  it("lists the other tabs that have matches, in tab order, and skips the current tab", () => {
    expect(tabsWithMatchesElsewhere(searchHelp("auto-layout"), "features")).toEqual(["shortcuts", "tips", "manual"]);
  });
});

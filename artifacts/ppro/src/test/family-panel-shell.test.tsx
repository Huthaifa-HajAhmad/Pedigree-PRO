import { computeHash } from "@workspace/crypto";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import {
  FamilyInterviewPanel,
  computeWantsPropertiesPanelOpen,
} from "@/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel";

describe("Family panel shell & ephemeral state (Task 4.1)", () => {
  it("toggles familyPanelOpen and familyPanelMode without mutating canvas, hash, history, or future", () => {
    const seededState = {
      ...INITIAL_STATE,
      canvas: {
        nodes: [
          {
            id: "p1",
            type: "female" as const,
            affected: true,
            carrier: false,
            deceased: false,
            proband: true,
            label: "Proband",
            age: "28",
            x: 200,
            y: 240,
          },
        ],
        edges: [],
        annotations: [],
      },
      history: [{ nodes: [], edges: [], annotations: [] }],
      future: [{ nodes: [], edges: [], annotations: [] }],
    };

    const hashBefore = computeHash(JSON.stringify(seededState.canvas));

    const opened = pedigreeEditorReducer(seededState, {
      type: "SET_STATE",
      patch: { familyPanelOpen: true, familyPanelMode: "listen" },
    });
    expect(opened.familyPanelOpen).toBe(true);
    expect(opened.familyPanelMode).toBe("listen");
    expect(opened.canvas).toBe(seededState.canvas);
    expect(computeHash(JSON.stringify(opened.canvas))).toBe(hashBefore);
    expect(opened.history).toBe(seededState.history);
    expect(opened.future).toBe(seededState.future);

    const switchedMode = pedigreeEditorReducer(opened, {
      type: "SET_STATE",
      patch: { familyPanelMode: "sweep" },
    });
    expect(switchedMode.familyPanelMode).toBe("sweep");
    expect(computeHash(JSON.stringify(switchedMode.canvas))).toBe(hashBefore);
    expect(switchedMode.history).toBe(seededState.history);
    expect(switchedMode.future).toBe(seededState.future);
  });

  it("gates PropertiesPanel while familyPanelOpen is true until forcePropertiesPanel is set, and resets on selection switch", () => {
    const base = {
      ...INITIAL_STATE,
      familyPanelOpen: true,
      forcePropertiesPanel: false,
      selectedIds: new Set(["n1"]),
      hasQuickSettingsTarget: false,
    };

    expect(computeWantsPropertiesPanelOpen(base)).toBe(false);
    expect(computeWantsPropertiesPanelOpen({ ...base, forcePropertiesPanel: true })).toBe(true);
    expect(computeWantsPropertiesPanelOpen({ ...base, familyPanelOpen: false })).toBe(true);

    const forced = pedigreeEditorReducer(
      { ...INITIAL_STATE, familyPanelOpen: true, forcePropertiesPanel: true, selectedIds: new Set(["n1"]) },
      { type: "SET_STATE", patch: { selectedIds: new Set(["n2"]) } },
    );
    expect(forced.forcePropertiesPanel).toBe(false);
  });

  it("renders FamilyInterviewPanel shell with Listen/Sweep toggle, progress bar, collapse, and Advanced trigger", () => {
    const onModeChange = vi.fn();
    const onClose = vi.fn();
    const onOpenAdvanced = vi.fn();

    render(
      <FamilyInterviewPanel
        open
        mode="listen"
        width={360}
        onResizeMouseDown={vi.fn()}
        onModeChange={onModeChange}
        onClose={onClose}
        onOpenAdvanced={onOpenAdvanced}
        selectedCount={1}
      />,
    );

    const panel = document.querySelector('[data-family-panel="true"]');
    expect(panel).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /sweep/i }));
    expect(onModeChange).toHaveBeenCalledWith("sweep");

    fireEvent.click(screen.getByRole("button", { name: /advanced/i }));
    expect(onOpenAdvanced).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /collapse|close family panel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("selects a placeholder row without promoting it", () => {
    const onSelectNode = vi.fn();
    const nodes = [
      {
        id: "mgm",
        type: "female" as const,
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Maternal GM",
        age: "",
        x: 0,
        y: 0,
        isPlaceholder: true,
      },
    ];

    render(
      <FamilyInterviewPanel
        open
        mode="listen"
        width={360}
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={vi.fn()}
        onOpenAdvanced={vi.fn()}
        selectedCount={0}
        nodes={nodes}
        selectedIds={new Set()}
        onSelectNode={onSelectNode}
      />,
    );

    fireEvent.click(screen.getByTestId("family-row-mgm"));
    expect(onSelectNode).toHaveBeenCalledWith("mgm");
    expect(nodes[0]!.isPlaceholder).toBe(true);
  });

  it("dismisses overlay drawer on swipe-left touch gesture", () => {
    const onClose = vi.fn();
    render(
      <FamilyInterviewPanel
        open
        mode="listen"
        width={360}
        isOverlay
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={onClose}
        onOpenAdvanced={vi.fn()}
        selectedCount={0}
      />,
    );

    const aside = document.querySelector('[data-family-panel="true"]')!;
    fireEvent.touchStart(aside, { touches: [{ clientX: 280, clientY: 200 }] });
    fireEvent.touchEnd(aside, { changedTouches: [{ clientX: 160, clientY: 205 }] });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores horizontal swipe-left touch gesture when docked (isOverlay is false)", () => {
    const onClose = vi.fn();
    render(
      <FamilyInterviewPanel
        open
        mode="listen"
        width={360}
        isOverlay={false}
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={onClose}
        onOpenAdvanced={vi.fn()}
        selectedCount={0}
      />,
    );

    const aside = document.querySelector('[data-family-panel="true"]')!;
    fireEvent.touchStart(aside, { touches: [{ clientX: 280, clientY: 200 }] });
    fireEvent.touchEnd(aside, { changedTouches: [{ clientX: 140, clientY: 202 }] });
    expect(onClose).not.toHaveBeenCalled();
  });
});

import { render, screen, fireEvent, within, act } from "@testing-library/react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { describe, it, expect, vi } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { AgeKeypadPopover } from "@/features/pedigree-editor/panels/family-interview/AgeKeypadPopover";
import { FamilyInterviewPanel } from "@/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { addInterviewSibling } from "@/features/pedigree-editor/utils/interview-mutations";
import { usePedigreeKeyboard } from "@/hooks/use-pedigree-keyboard";

function KeyboardHarness({
  onAddNode,
  onUndo,
  onRedo,
  onSpaceHeld,
  onCopySelectedNodes,
  onPasteNodes,
}: {
  onAddNode: (t: PedigreeNode["type"]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSpaceHeld: Dispatch<SetStateAction<boolean>>;
  onCopySelectedNodes?: () => void;
  onPasteNodes?: () => void;
}) {
  usePedigreeKeyboard({
    deleteSelected: vi.fn(),
    deleteAnnotation: vi.fn(),
    selectedAnnotationId: null,
    selectedNode: null,
    updateSelectedNode: vi.fn(),
    addNode: onAddNode,
    addContextNode: vi.fn(),
    undo: onUndo,
    redo: onRedo,
    navigateArrow: vi.fn(),
    showSearch: false,
    fitToScreen: vi.fn(),
    runAutoLayout: vi.fn(),
    setShowSearch: vi.fn(),
    setSearchQuery: vi.fn(),
    setSelectedIds: vi.fn(),
    setLinkMode: vi.fn(),
    setLinkSource: vi.fn(),
    setSelectedAnnotationId: vi.fn(),
    setViewBox: vi.fn(),
    spaceHeldRef: { current: false },
    setSpaceHeld: onSpaceHeld,
    searchInputRef: { current: null },
    twinSelectMode: false,
    setTwinSelectMode: vi.fn(),
    clearTwinCandidates: vi.fn(),
    selectedIds: new Set(),
    canvasNodes: [],
    createCoupleAndChild: vi.fn(),
    createCoupleEdge: vi.fn(),
    createConsanguinityEdge: vi.fn(),
    W: 1400,
    H: 900,
    isPreviewMode: false,
    copySelectedNodes: onCopySelectedNodes,
    pasteNodes: onPasteNodes,
  });

  return (
    <div>
      <button type="button" data-testid="outside-panel-btn">
        Outside Panel
      </button>
      <div data-family-panel="true">
        <button type="button" data-testid="inside-panel-btn">
          Inside Panel
        </button>
      </div>
    </div>
  );
}

describe("Listen outline UI, AgeKeypadPopover, and keyboard guard (Task 5.2a)", () => {
  it("adds 3 sisters immediately with +Sister and toggles Unknown status distinctly", () => {
    function Harness() {
      const [canvas, setCanvas] = useState<CanvasData>(() => seedBaseFamily().canvas);
      const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(["proband"]));
      return (
        <FamilyInterviewPanel
          open
          mode="listen"
          width={360}
          onResizeMouseDown={vi.fn()}
          onModeChange={vi.fn()}
          onClose={vi.fn()}
          onOpenAdvanced={vi.fn()}
          selectedCount={selectedIds.size}
          canvas={canvas}
          nodes={canvas.nodes}
          selectedIds={selectedIds}
          onSelectNode={(id) => setSelectedIds(new Set([id]))}
          onAddSibling={(sourceId, sex) => {
            const res = addInterviewSibling(canvas, sourceId, sex);
            setCanvas(res.canvas);
          }}
          onUpdateNode={(nodeId, updater) =>
            setCanvas((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
            }))
          }
        />
      );
    }

    render(<Harness />);

    const sisterBtn = screen.getByRole("button", { name: /\+Sister/i });
    fireEvent.click(sisterBtn);
    fireEvent.click(sisterBtn);
    fireEvent.click(sisterBtn);

    // 7 base nodes + 3 added sisters = 10 rows
    expect(screen.getAllByText(/Sister/i).length).toBeGreaterThanOrEqual(3);

    const statusGroup = screen.getByRole("group", { name: "Clinical status" });
    fireEvent.click(within(statusGroup).getByRole("button", { name: "Unknown" }));
    expect(within(statusGroup).getByRole("button", { name: "Unknown" })).toHaveAttribute("aria-pressed", "true");
    expect(within(statusGroup).getByRole("button", { name: "Affected" })).toHaveAttribute("aria-pressed", "false");
  });

  it("buffers keypad edits locally until Done or Enter, discards on Cancel/Escape/outside click, and commits in one undo step", async () => {
    const onChangeSpy = vi.fn();

    function KeypadHarness() {
      const [state, setState] = useState({ age: "", deceased: false, ageUnknown: false });
      return (
        <div>
          <button type="button" data-testid="outside-target">
            Outside
          </button>
          <span data-testid="age-out">{state.age}</span>
          <span data-testid="dec-out">{String(state.deceased)}</span>
          <span data-testid="unk-out">{String(state.ageUnknown)}</span>
          <AgeKeypadPopover
            age={state.age}
            deceased={state.deceased}
            ageUnknown={state.ageUnknown}
            onChange={(patch) => {
              onChangeSpy(patch);
              setState((prev) => ({ ...prev, ...patch }));
            }}
          />
        </div>
      );
    }

    render(<KeypadHarness />);

    // ~45 stays in local buffer until Done
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "~" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    expect(screen.getByTestId("age-out").textContent).toBe("");
    expect(onChangeSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId("age-keypad-draft").textContent).toBe("~45");
    fireEvent.click(screen.getByRole("button", { name: "Done", exact: true }));
    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("age-out").textContent).toBe("~45");

    // Cancel discards buffered changes
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "9" }));
    expect(screen.getByTestId("age-keypad-draft").textContent).toBe("9");
    fireEvent.click(screen.getByRole("button", { name: "Cancel", exact: true }));
    expect(screen.getByTestId("age-out").textContent).toBe("~45");
    expect(onChangeSpy).toHaveBeenCalledTimes(1);

    // Escape discards buffered changes
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "8" }));
    fireEvent.keyDown(screen.getByTestId("age-keypad-draft"), { key: "Escape" });
    expect(screen.getByTestId("age-out").textContent).toBe("~45");
    expect(onChangeSpy).toHaveBeenCalledTimes(1);

    // Outside click discards buffered changes (allow Radix DismissableLayer's setTimeout(0) listener to attach)
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    expect(screen.getByTestId("age-keypad-draft").textContent).toBe("7");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    fireEvent.pointerDown(screen.getByTestId("outside-target"));
    fireEvent.click(screen.getByTestId("outside-target"));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.queryByTestId("age-keypad-draft")).toBeNull();
    expect(screen.getByTestId("age-out").textContent).toBe("~45");
    expect(onChangeSpy).toHaveBeenCalledTimes(1);

    // Clear then † 6 4 + Enter commits deceased=true, age="d. 64" in a single call
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "†" }));
    fireEvent.click(screen.getByRole("button", { name: "6" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    expect(screen.getByTestId("age-out").textContent).toBe("~45");
    fireEvent.keyDown(screen.getByTestId("age-keypad-draft"), { key: "Enter" });
    expect(onChangeSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("dec-out").textContent).toBe("true");
    expect(screen.getByTestId("age-out").textContent).toBe("d. 64");

    // 40s shortcut + Done
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "40s" }));
    fireEvent.click(screen.getByRole("button", { name: "Done", exact: true }));
    expect(screen.getByTestId("age-out").textContent).toBe("40s");
    expect(onChangeSpy).toHaveBeenCalledTimes(3);

    // Unknown clears age and sets ageUnknown on Done
    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByTestId("button-age-unknown"));
    expect(screen.getByTestId("age-out").textContent).toBe("40s");
    fireEvent.click(screen.getByRole("button", { name: "Done", exact: true }));
    expect(screen.getByTestId("age-out").textContent).toBe("");
    expect(screen.getByTestId("unk-out").textContent).toBe("true");
    expect(onChangeSpy).toHaveBeenCalledTimes(4);
  });

  it("produces a single undo step for a multi-digit age committed through AgeKeypadPopover", () => {
    const base = seedBaseFamily().canvas;
    let editorState = { ...INITIAL_STATE, canvas: base };

    render(
      <AgeKeypadPopover
        age=""
        deceased={false}
        ageUnknown={false}
        onChange={(patch) => {
          editorState = pedigreeEditorReducer(editorState, {
            type: "UPDATE_CANVAS",
            updater: (prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) =>
                n.id === "proband"
                  ? {
                      ...n,
                      ...(patch.age !== undefined ? { age: patch.age } : {}),
                      ...(patch.deceased !== undefined ? { deceased: patch.deceased } : {}),
                    }
                  : n,
              ),
            }),
          });
        }}
      />,
    );

    fireEvent.click(screen.getByTestId("button-age-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(editorState.history).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Done", exact: true }));
    expect(editorState.history).toHaveLength(1);
    expect(editorState.canvas.nodes.find((n) => n.id === "proband")?.age).toBe("42");

    const undone = pedigreeEditorReducer(editorState, { type: "UNDO" });
    expect(undone.canvas.nodes.find((n) => n.id === "proband")?.age).toBe("");
  });

  it("blocks single-key shortcuts and Space pan inside [data-family-panel='true'] while preserving Ctrl+Z / Ctrl+Y", () => {
    const onAddNode = vi.fn();
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    const onSpaceHeld = vi.fn();

    render(<KeyboardHarness onAddNode={onAddNode} onUndo={onUndo} onRedo={onRedo} onSpaceHeld={onSpaceHeld} />);

    const btn = screen.getByTestId("inside-panel-btn");
    btn.focus();

    fireEvent.keyDown(btn, { key: "m" });
    fireEvent.keyDown(btn, { key: "1" });
    fireEvent.keyDown(btn, { key: " ", code: "Space" });
    expect(onAddNode).not.toHaveBeenCalled();
    expect(onSpaceHeld).not.toHaveBeenCalled();

    fireEvent.keyDown(btn, { key: "z", ctrlKey: true });
    expect(onUndo).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(btn, { key: "y", ctrlKey: true });
    expect(onRedo).toHaveBeenCalledTimes(1);
  });

  it("skips Ctrl/Cmd+C, V, X canvas shortcuts inside [data-family-panel='true'] while running them outside", () => {
    const onCopy = vi.fn();
    const onPaste = vi.fn();
    const onUndo = vi.fn();

    render(
      <KeyboardHarness
        onAddNode={vi.fn()}
        onUndo={onUndo}
        onRedo={vi.fn()}
        onSpaceHeld={vi.fn()}
        onCopySelectedNodes={onCopy}
        onPasteNodes={onPaste}
      />,
    );

    const insideBtn = screen.getByTestId("inside-panel-btn");
    insideBtn.focus();

    for (const key of ["c", "v", "x"]) {
      const ev = new KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true, cancelable: true });
      insideBtn.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
    }
    expect(onCopy).not.toHaveBeenCalled();
    expect(onPaste).not.toHaveBeenCalled();

    // Ctrl+Z still works from inside the panel
    const undoEv = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });
    insideBtn.dispatchEvent(undoEv);
    expect(undoEv.defaultPrevented).toBe(true);
    expect(onUndo).toHaveBeenCalledTimes(1);

    // Outside the panel, Ctrl+C / Ctrl+V trigger node copy/paste
    const outsideBtn = screen.getByTestId("outside-panel-btn");
    outsideBtn.focus();
    fireEvent.keyDown(outsideBtn, { key: "c", ctrlKey: true });
    fireEvent.keyDown(outsideBtn, { key: "v", ctrlKey: true });
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onPaste).toHaveBeenCalledTimes(1);
  });

  it("adds free-text features, syncs condition & family chips, toggles chips on another node, sets onsetAge, and expands More", () => {
    function FeaturesHarness() {
      const [canvas, setCanvas] = useState<CanvasData>(() => seedBaseFamily().canvas);
      const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(["proband"]));
      const proband = canvas.nodes.find((n) => n.id === "proband")!;
      return (
        <div>
          <span data-testid="proband-condition">{proband.condition ?? ""}</span>
          <span data-testid="proband-onset">{proband.features?.[0]?.onsetAge ?? ""}</span>
          <span data-testid="mother-features">
            {canvas.nodes
              .find((n) => n.id === "mother")
              ?.features?.map((f) => f.text)
              .join(",") ?? ""}
          </span>
          <FamilyInterviewPanel
            open
            mode="listen"
            width={360}
            onResizeMouseDown={vi.fn()}
            onModeChange={vi.fn()}
            onClose={vi.fn()}
            onOpenAdvanced={vi.fn()}
            selectedCount={selectedIds.size}
            canvas={canvas}
            nodes={canvas.nodes}
            selectedIds={selectedIds}
            onSelectNode={(id) => setSelectedIds(new Set([id]))}
            onUpdateCanvas={(updater) => setCanvas((prev) => updater(prev))}
            onUpdateNode={(nodeId, updater) =>
              setCanvas((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
              }))
            }
          />
        </div>
      );
    }

    render(<FeaturesHarness />);

    const input = screen.getByPlaceholderText(/\+ Add feature/i);
    fireEvent.change(input, { target: { value: "Sensorineural hearing loss" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByTestId("proband-condition").textContent).toBe("Sensorineural hearing loss");

    // Set onsetAge via onset keypad popover (commits on Done)
    fireEvent.click(screen.getByTestId("button-onset-trigger-0"));
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getByTestId("proband-onset").textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Done", exact: true }));
    expect(screen.getByTestId("proband-onset").textContent).toBe("12");

    // Switch to Mother and tap reusable family chip in one tap
    fireEvent.click(screen.getByTestId("family-row-mother"));
    fireEvent.click(screen.getByTestId("chip-family-feature-0"));
    expect(screen.getByTestId("mother-features").textContent).toBe("Sensorineural hearing loss");

    // Tap again to toggle off
    fireEvent.click(screen.getByTestId("chip-family-feature-0"));
    expect(screen.getByTestId("mother-features").textContent).toBe("");

    // Expand More section
    expect(screen.queryByLabelText(/Clinical notes/i)).toBeNull();
    fireEvent.click(screen.getByTestId("button-more-details"));
    expect(screen.getByLabelText(/Clinical notes/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Carrier/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Adopted/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Stillbirth/i })).toBeTruthy();
  });
});

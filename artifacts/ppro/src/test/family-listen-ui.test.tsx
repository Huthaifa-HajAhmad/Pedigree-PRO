import { render, screen, fireEvent, within } from "@testing-library/react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { describe, it, expect, vi } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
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
}: {
  onAddNode: (t: PedigreeNode["type"]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSpaceHeld: Dispatch<SetStateAction<boolean>>;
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
  });

  return (
    <div data-family-panel="true">
      <button type="button" data-testid="inside-panel-btn">
        Inside Panel
      </button>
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

  it("formats ~45, d. 64 (with deceased=true), 40s, and ageUnknown via AgeKeypadPopover", () => {
    function KeypadHarness() {
      const [state, setState] = useState({ age: "", deceased: false, ageUnknown: false });
      return (
        <div>
          <span data-testid="age-out">{state.age}</span>
          <span data-testid="dec-out">{String(state.deceased)}</span>
          <span data-testid="unk-out">{String(state.ageUnknown)}</span>
          <AgeKeypadPopover
            age={state.age}
            deceased={state.deceased}
            ageUnknown={state.ageUnknown}
            onChange={(patch) => setState((prev) => ({ ...prev, ...patch }))}
          />
        </div>
      );
    }

    render(<KeypadHarness />);
    fireEvent.click(screen.getByTestId("button-age-trigger"));

    // ~45
    fireEvent.click(screen.getByRole("button", { name: "~" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    expect(screen.getByTestId("age-out").textContent).toBe("~45");

    // Clear then † 6 4 -> deceased=true, age="d. 64"
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "†" }));
    fireEvent.click(screen.getByRole("button", { name: "6" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    expect(screen.getByTestId("dec-out").textContent).toBe("true");
    expect(screen.getByTestId("age-out").textContent).toBe("d. 64");

    // 40s shortcut
    fireEvent.click(screen.getByRole("button", { name: "40s" }));
    expect(screen.getByTestId("age-out").textContent).toBe("40s");

    // Unknown clears age and sets ageUnknown
    fireEvent.click(screen.getByTestId("button-age-unknown"));
    expect(screen.getByTestId("age-out").textContent).toBe("");
    expect(screen.getByTestId("unk-out").textContent).toBe("true");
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
});

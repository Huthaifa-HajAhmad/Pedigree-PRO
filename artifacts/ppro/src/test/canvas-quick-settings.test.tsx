import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { CanvasConfigProvider, useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import {
  CanvasHoverHintPill,
  HOVER_HINT_DELAY_MS,
  QUICK_SETTINGS_HINT_RETIRE_COUNT,
  recordQuickSettingsUsage,
  useCanvasHoverHint,
} from "@/features/pedigree-editor/overlay/CanvasHoverHintPill";
import { CanvasQuickSettingsPopover } from "@/features/pedigree-editor/overlay/CanvasQuickSettingsPopover";
import type { QuickSettingsTarget } from "@/features/pedigree-editor/overlay/quick-settings/types";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";

function ConfigObserver({ onRead }: { onRead: (cfg: ReturnType<typeof useCanvasConfig>["config"]) => void }) {
  const { config } = useCanvasConfig();
  onRead(config);
  return null;
}

const sampleEdges: PedigreeEdge[] = [{ id: "e1", sourceId: "n1", targetId: "n2", type: "couple" }];

const sampleNode: PedigreeNode = {
  id: "n1",
  x: 200,
  y: 200,
  type: "male",
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "Proband",
  age: "32",
  genotype: "+/-",
};

describe("CanvasQuickSettingsPopover", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("updates genotype size and offset immediately and resets section defaults", () => {
    let latestConfig: ReturnType<typeof useCanvasConfig>["config"] | null = null;
    const onRunAutoLayout = vi.fn();
    const target: QuickSettingsTarget = { kind: "genotype", clientX: 300, clientY: 200, nodeId: "n1" };

    render(
      <CanvasConfigProvider>
        <ConfigObserver onRead={(c) => (latestConfig = c)} />
        <CanvasQuickSettingsPopover
          target={target}
          edges={sampleEdges}
          showAutoLabels={true}
          showGenerationRail={true}
          generationRailMode="per-family"
          liveLayout={true}
          onSetShowAutoLabels={vi.fn()}
          onSetShowGenerationRail={vi.fn()}
          onSetGenerationRailMode={vi.fn()}
          onUpdateEdgeType={vi.fn()}
          onRunAutoLayout={onRunAutoLayout}
          onClose={vi.fn()}
        />
      </CanvasConfigProvider>,
    );

    expect(screen.getByTestId("quick-settings-genotype")).toBeInTheDocument();

    const sizeSlider = screen.getByLabelText("Font size");
    fireEvent.change(sizeSlider, { target: { value: "18" } });
    expect(latestConfig!.genotypeFontSize).toBe(18);
    expect(onRunAutoLayout).toHaveBeenCalledTimes(1);

    const offsetSlider = screen.getByLabelText("Vertical offset");
    fireEvent.change(offsetSlider, { target: { value: "9" } });
    expect(latestConfig!.genotypeOffset).toBe(9);
    expect(onRunAutoLayout).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: /reset defaults/i }));
    expect(latestConfig!.genotypeFontSize).toBe(12);
    expect(latestConfig!.genotypeOffset).toBe(3);
  });

  it("allows switching relationship edge type and adjusting line thickness on edge double-click", () => {
    let latestConfig: ReturnType<typeof useCanvasConfig>["config"] | null = null;
    const onUpdateEdgeType = vi.fn();
    const target: QuickSettingsTarget = { kind: "edge", edgeId: "e1", clientX: 250, clientY: 250 };

    render(
      <CanvasConfigProvider>
        <ConfigObserver onRead={(c) => (latestConfig = c)} />
        <CanvasQuickSettingsPopover
          target={target}
          edges={sampleEdges}
          showAutoLabels={true}
          showGenerationRail={true}
          generationRailMode="per-family"
          liveLayout={false}
          onSetShowAutoLabels={vi.fn()}
          onSetShowGenerationRail={vi.fn()}
          onSetGenerationRailMode={vi.fn()}
          onUpdateEdgeType={onUpdateEdgeType}
          onRunAutoLayout={vi.fn()}
          onClose={vi.fn()}
        />
      </CanvasConfigProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Consanguinity" }));
    expect(onUpdateEdgeType).toHaveBeenCalledWith("e1", "consanguinity");

    fireEvent.change(screen.getByLabelText("Line thickness"), { target: { value: "3" } });
    expect(latestConfig!.edgeWidthNormal).toBe(3);
  });

  it("closes on Escape and adjusts rail & sibship settings", () => {
    const onClose = vi.fn();
    const onSetMode = vi.fn();
    const target: QuickSettingsTarget = { kind: "rail", clientX: 100, clientY: 200 };

    render(
      <CanvasConfigProvider>
        <CanvasQuickSettingsPopover
          target={target}
          edges={sampleEdges}
          showAutoLabels={true}
          showGenerationRail={true}
          generationRailMode="per-family"
          liveLayout={false}
          onSetShowAutoLabels={vi.fn()}
          onSetShowGenerationRail={vi.fn()}
          onSetGenerationRailMode={onSetMode}
          onUpdateEdgeType={vi.fn()}
          onRunAutoLayout={vi.fn()}
          onClose={onClose}
        />
      </CanvasConfigProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Global" }));
    expect(onSetMode).toHaveBeenCalledWith("global");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("routes double-click on NodeShape sub-elements (genotype, label, age) without breaking node selection/drag", () => {
    const onNodeClick = vi.fn();
    const onNodeDragStart = vi.fn();
    const onNodeDbl = vi.fn();
    const onSubDbl = vi.fn();

    const { container } = render(
      <CanvasConfigProvider>
        <svg>
          <NodeShape
            node={sampleNode}
            selected={false}
            isLinkSource={false}
            invalid={false}
            autoLabel="I:1"
            onClick={onNodeClick}
            onDragStart={onNodeDragStart}
            onContextMenu={vi.fn()}
            onDoubleClick={onNodeDbl}
            onSubElementDoubleClick={onSubDbl}
          />
        </svg>
      </CanvasConfigProvider>,
    );

    const genoGroup = container.querySelector("#node-genotype-n1")!;
    // Single mousedown/click still reaches node for selection/drag
    fireEvent.mouseDown(genoGroup, { clientX: 210, clientY: 250 });
    fireEvent.click(genoGroup, { clientX: 210, clientY: 250 });
    expect(onNodeDragStart).toHaveBeenCalledTimes(1);
    expect(onNodeClick).toHaveBeenCalledTimes(1);

    // Double-click stops propagation and opens the exact sub-element popover
    fireEvent.doubleClick(genoGroup, { clientX: 210, clientY: 250 });
    expect(onSubDbl).toHaveBeenCalledWith("genotype", "n1", expect.anything());
    expect(onNodeDbl).not.toHaveBeenCalled();

    const labelGroup = container.querySelector("#node-label-n1")!;
    fireEvent.doubleClick(labelGroup, { clientX: 200, clientY: 230 });
    expect(onSubDbl).toHaveBeenCalledWith("label", "n1", expect.anything());

    const ageGroup = container.querySelector("#node-age-n1")!;
    fireEvent.doubleClick(ageGroup, { clientX: 200, clientY: 240 });
    expect(onSubDbl).toHaveBeenCalledWith("age", "n1", expect.anything());
    expect(onNodeDbl).not.toHaveBeenCalled();
  });

  it("moves focus into the popover dialog on open and closes on capture-phase outside pointerdown", () => {
    const onClose = vi.fn();
    const outsideBtn = document.createElement("button");
    outsideBtn.addEventListener("mousedown", (e) => e.stopPropagation());
    document.body.appendChild(outsideBtn);

    const target: QuickSettingsTarget = { kind: "node", clientX: 200, clientY: 200 };
    render(
      <CanvasConfigProvider>
        <CanvasQuickSettingsPopover
          target={target}
          edges={sampleEdges}
          showAutoLabels={true}
          showGenerationRail={true}
          generationRailMode="per-family"
          liveLayout={false}
          onSetShowAutoLabels={vi.fn()}
          onSetShowGenerationRail={vi.fn()}
          onSetGenerationRailMode={vi.fn()}
          onUpdateEdgeType={vi.fn()}
          onRunAutoLayout={vi.fn()}
          onClose={onClose}
        />
      </CanvasConfigProvider>,
    );

    const dialog = screen.getByTestId("quick-settings-node");
    expect(document.activeElement).toBe(dialog);

    fireEvent.pointerDown(outsideBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
    outsideBtn.remove();
  });

  it("portals to document.body and keeps its screen coordinates locked while adjusting sliders", () => {
    const anchor = document.createElement("div");
    anchor.id = "test-anchor-geno";
    document.body.appendChild(anchor);
    let rectLeft = 300;
    vi.spyOn(anchor, "getBoundingClientRect").mockImplementation(() => ({
      left: rectLeft,
      right: rectLeft + 40,
      top: 200,
      bottom: 220,
      width: 40,
      height: 20,
      x: rectLeft,
      y: 200,
      toJSON: () => {},
    }));

    const target: QuickSettingsTarget = {
      kind: "genotype",
      anchorElementId: "test-anchor-geno",
      clientX: 320,
      clientY: 210,
    };

    const { container } = render(
      <CanvasConfigProvider>
        <CanvasQuickSettingsPopover
          target={target}
          edges={sampleEdges}
          showAutoLabels={true}
          showGenerationRail={true}
          generationRailMode="per-family"
          liveLayout={false}
          onSetShowAutoLabels={vi.fn()}
          onSetShowGenerationRail={vi.fn()}
          onSetGenerationRailMode={vi.fn()}
          onUpdateEdgeType={vi.fn()}
          onRunAutoLayout={vi.fn()}
          onClose={vi.fn()}
        />
      </CanvasConfigProvider>,
    );

    const dialog = screen.getByTestId("quick-settings-genotype");
    // Rendered via portal directly under document.body, outside container
    expect(dialog.parentElement).toBe(document.body);
    expect(container.contains(dialog)).toBe(false);

    const initialLeft = dialog.style.left;
    const initialTop = dialog.style.top;

    // Simulate canvas reflow moving the underlying anchor element while user drags slider
    rectLeft = 650;
    fireEvent.change(screen.getByLabelText("Font size"), { target: { value: "20" } });
    expect(dialog.style.left).toBe(initialLeft);
    expect(dialog.style.top).toBe(initialTop);

    anchor.remove();
  });
});

describe("useCanvasHoverHint & CanvasHoverHintPill", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a screen-space tooltip only after prolonged hover and hides immediately on leave", () => {
    const { result } = renderHook(() => useCanvasHoverHint(false));

    act(() => {
      result.current.showHint({
        text: "Double-click to adjust genotype style",
        isQuickSettingsOnly: true,
        clientX: 200,
        clientY: 200,
      });
    });

    act(() => {
      vi.advanceTimersByTime(HOVER_HINT_DELAY_MS - 100);
    });
    expect(result.current.activeHint).toBeNull();

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.activeHint?.text).toBe("Double-click to adjust genotype style");

    const { rerender } = render(<CanvasHoverHintPill hint={result.current.activeHint} />);
    expect(screen.getByTestId("canvas-hover-hint")).toHaveTextContent("Double-click to adjust genotype style");

    act(() => {
      result.current.hideHint();
    });
    rerender(<CanvasHoverHintPill hint={result.current.activeHint} />);
    expect(screen.queryByTestId("canvas-hover-hint")).not.toBeInTheDocument();
  });

  it("auto-retires quick-settings-only hints after 3 uses while preserving Ctrl+drag fallback", () => {
    for (let i = 0; i < QUICK_SETTINGS_HINT_RETIRE_COUNT; i++) {
      recordQuickSettingsUsage();
    }

    const { result } = renderHook(() => useCanvasHoverHint(false));

    // Quick-settings-only hint stays quiet once retired
    act(() => {
      result.current.showHint({
        text: "Double-click to adjust genotype style",
        isQuickSettingsOnly: true,
        clientX: 200,
        clientY: 200,
      });
      vi.advanceTimersByTime(HOVER_HINT_DELAY_MS + 50);
    });
    expect(result.current.activeHint).toBeNull();

    // Combined hint falls back to Ctrl+drag copy
    act(() => {
      result.current.showHint({
        text: "Double-click for style · Ctrl+drag to extend",
        isQuickSettingsOnly: false,
        fallbackText: "Ctrl+drag → extend line",
        clientX: 200,
        clientY: 200,
      });
      vi.advanceTimersByTime(HOVER_HINT_DELAY_MS + 50);
    });
    expect(result.current.activeHint?.text).toBe("Ctrl+drag → extend line");
  });
});

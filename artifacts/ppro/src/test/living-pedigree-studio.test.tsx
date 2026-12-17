import { fireEvent, render, screen } from "@testing-library/react";
import { computeHash } from "@workspace/crypto";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import { NODE_SIZE, type PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { ConsanguinityLoomPopover } from "@/features/pedigree-editor/interview-studio/ConsanguinityLoomPopover";
import { InterviewCanvasOverlay } from "@/features/pedigree-editor/interview-studio/InterviewCanvasOverlay";
import { InterviewFlightDeck } from "@/features/pedigree-editor/interview-studio/InterviewFlightDeck";
import { InterviewTopHud } from "@/features/pedigree-editor/interview-studio/InterviewTopHud";
import { SpatialHalo } from "@/features/pedigree-editor/interview-studio/SpatialHalo";
import { useInterviewSpotlightCamera } from "@/features/pedigree-editor/interview-studio/useInterviewSpotlightCamera";
import {
  addInterviewSiblingsBatch,
  computeConsanguinityPreview,
  computeInterviewSummary,
  formatInbreedingFraction,
  getUnaskedSiblingIds,
  markUnaskedSiblingsUnaffected,
} from "@/features/pedigree-editor/interview-studio/interview-batch-mutations";
import {
  parseInterviewShorthand,
  previewInterviewShorthand,
} from "@/features/pedigree-editor/interview-studio/interview-shorthand";
import {
  applyInterviewClinicalStatus,
  getInterviewClinicalStatus,
} from "@/features/pedigree-editor/interview-studio/interview-status";
import { computeWantsPropertiesPanelOpen } from "@/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { tryApplyCoupleRelationship } from "@/features/pedigree-editor/utils/consanguinity-builder";
import {
  addInterviewChild,
  addInterviewPartner,
  addInterviewSibling,
} from "@/features/pedigree-editor/utils/interview-mutations";
import { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";
import { usePedigreeKeyboard } from "@/hooks/use-pedigree-keyboard";
import { prepareSvgForExport } from "@/lib/exporters/svgCapture";

async function checkA11y(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations).toEqual([]);
}

const NOOP = () => {};

function makeNode(overrides: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id: "n1",
    type: "female",
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 100,
    y: 100,
    ...overrides,
  };
}

describe("Living Pedigree Studio — clinical status, batch ops, loom, shorthand, and components", () => {
  it("distinguishes not_asked placeholders from explicit unknown and suppresses placeholder question marks on canvas", () => {
    const placeholder = makeNode({ id: "ph", isPlaceholder: true });
    expect(getInterviewClinicalStatus(placeholder)).toBe("not_asked");

    const explicitUnknown = applyInterviewClinicalStatus(placeholder, "unknown");
    expect(explicitUnknown.isPlaceholder).toBe(false);
    expect(explicitUnknown.interview?.statusUnknown).toBe(true);
    expect(getInterviewClinicalStatus(explicitUnknown)).toBe("unknown");

    const unaffected = applyInterviewClinicalStatus(explicitUnknown, "unaffected");
    expect(unaffected.affected).toBe(false);
    expect(unaffected.interview?.statusUnknown).toBe(false);
    expect(getInterviewClinicalStatus(unaffected)).toBe("unaffected");

    const { container: phContainer } = render(
      <svg>
        <NodeShape
          node={placeholder}
          selected={false}
          isLinkSource={false}
          isTwinCandidate={false}
          invalid={false}
          hasEdges={false}
          renderOffsetY={0}
          onClick={NOOP}
          onDragStart={NOOP}
          onContextMenu={NOOP}
          onDoubleClick={NOOP}
          isPlaceholder
        />
      </svg>,
    );
    expect(phContainer.textContent).not.toContain("?");

    const { container: unkContainer } = render(
      <svg>
        <NodeShape
          node={explicitUnknown}
          selected={false}
          isLinkSource={false}
          isTwinCandidate={false}
          invalid={false}
          hasEdges={false}
          renderOffsetY={0}
          onClick={NOOP}
          onDragStart={NOOP}
          onContextMenu={NOOP}
          onDoubleClick={NOOP}
          isPlaceholder={false}
        />
      </svg>,
    );
    expect(unkContainer.textContent).toContain("?");
  });

  it("adds batch siblings in a single overlap-free pass and marks unasked siblings unaffected without overriding answered ones", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const { canvas: with4Sisters, createdIds } = addInterviewSiblingsBatch(base, probandId, "female", 4);
    expect(createdIds).toHaveLength(4);
    expect(with4Sisters.nodes).toHaveLength(base.nodes.length + 4);

    // Proband generation row must remain horizontally separated by at least NODE_SIZE.
    const sibRow = with4Sisters.nodes.filter((n) => n.y === with4Sisters.nodes.find((p) => p.id === probandId)!.y);
    const xs = sibRow.map((n) => n.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i += 1) {
      expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
    }

    // Mark the first created sister explicitly affected, leave others not_asked.
    const firstId = createdIds[0]!;
    const withOneAffected = {
      ...with4Sisters,
      nodes: with4Sisters.nodes.map((n) => (n.id === firstId ? applyInterviewClinicalStatus(n, "affected") : n)),
    };

    const cleared = markUnaskedSiblingsUnaffected(withOneAffected, probandId);
    expect(cleared.updatedIds).toHaveLength(3);
    expect(cleared.updatedIds).not.toContain(firstId);
    expect(getInterviewClinicalStatus(cleared.canvas.nodes.find((n) => n.id === firstId)!)).toBe("affected");
    for (const id of createdIds.slice(1)) {
      expect(getInterviewClinicalStatus(cleared.canvas.nodes.find((n) => n.id === id)!)).toBe("unaffected");
    }
  });

  it("computes live consanguinity ghost previews and standard F fractions without mutating source canvas", () => {
    expect(formatInbreedingFraction(0.0625)).toBe("1/16");
    expect(formatInbreedingFraction(0.125)).toBe("1/8");
    expect(formatInbreedingFraction(0.015625)).toBe("1/64");

    const { canvas: base, probandId } = seedBaseFamily();
    const { canvas: withPartner, createdId: partnerId } = addInterviewPartner(base, probandId);
    const snapshot = JSON.stringify(withPartner);

    const preview = computeConsanguinityPreview(withPartner, probandId, partnerId, "first_cousins");
    expect(preview.ok).toBe(true);
    expect(preview.fLabel).toBe("F = 1/16");
    expect(preview.ghostNodes.length).toBeGreaterThan(0);
    expect(preview.ghostEdges.length).toBeGreaterThan(0);
    expect(JSON.stringify(withPartner)).toBe(snapshot);
  });

  it("parses and previews clinical shorthand cleanly including siblings, status, death age, phenotype, and 1c loop", () => {
    const parsed = parseInterviewShorthand("aff seizure 6y, 2sis");
    expect(parsed.status).toBe("affected");
    expect(parsed.age).toBe("6");
    expect(parsed.sisters).toBe(2);
    expect(parsed.features.some((f) => f.text.toLowerCase() === "seizure")).toBe(true);

    const decParsed = parseInterviewShorthand("d.64");
    expect(decParsed.deceased).toBe(true);
    expect(decParsed.age).toBe("d. 64");

    const { canvas: base, probandId } = seedBaseFamily();
    const res = previewInterviewShorthand(base, probandId, "parents 1c, 3sis");
    expect(res.hasCommands).toBe(true);
    expect(res.nextCanvas.nodes.length).toBeGreaterThan(base.nodes.length);
    expect(res.ghostNodes.length).toBeGreaterThan(0);
    expect(res.nextCanvas.edges.some((e) => e.type === "consanguinity")).toBe(true);
  });

  it("toggles interviewSpotlight cleanly without mutating canvas hash, history, or PropertiesPanel gate", () => {
    const { canvas } = seedBaseFamily();
    const canvasHash = computeHash(JSON.stringify(canvas));
    const opened = pedigreeEditorReducer(
      { ...INITIAL_STATE, canvas, selectedIds: new Set(["n_proband"]) },
      { type: "SET_STATE", patch: { familyPanelOpen: true } },
    );
    expect(opened.interviewSpotlight).toBe(true);
    expect(
      computeWantsPropertiesPanelOpen({
        ...opened,
        hasQuickSettingsTarget: false,
      }),
    ).toBe(false);

    const withoutSpotlight = pedigreeEditorReducer(opened, {
      type: "SET_STATE",
      patch: { interviewSpotlight: false },
    });
    expect(withoutSpotlight.interviewSpotlight).toBe(false);
    expect(computeHash(JSON.stringify(withoutSpotlight.canvas))).toBe(canvasHash);
    expect(withoutSpotlight.history).toHaveLength(0);
  });

  it("supports Spatial Halo burst clicks, Healthy Sibship Wave, Flight Deck 1-4 hotkeys, Loom preview, export hygiene, and a11y", async () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const withBatch = addInterviewSiblingsBatch(base, probandId, "female", 2).canvas;
    const withPartner = addInterviewPartner(withBatch, probandId);

    const onAddSibling = vi.fn();
    const onAddSiblingsBatch = vi.fn();
    const onOpenCoupleLoom = vi.fn();

    const { container: overlayContainer } = render(
      <>
        <svg data-pedigree-canvas>
          <g opacity={0.32} data-spotlight-dimmed="true">
            <circle cx={40} cy={40} r={10} />
          </g>
          <InterviewCanvasOverlay
            canvas={withPartner.canvas}
            familyOffsets={new Map()}
            selectedIds={new Set([probandId])}
            mode="listen"
            onOpenCoupleLoom={onOpenCoupleLoom}
          />
        </svg>
        <SpatialHalo
          sourceId={probandId}
          canAddParents={false}
          onPreview={vi.fn()}
          onAddSibling={onAddSibling}
          onAddSiblingsBatch={onAddSiblingsBatch}
          onAddChild={vi.fn()}
          onAddPartner={vi.fn()}
          onAddParents={vi.fn()}
        />
      </>,
    );

    fireEvent.click(screen.getByTestId("halo-add-sister"));
    expect(onAddSibling).toHaveBeenCalledWith(probandId, "female");

    fireEvent.click(screen.getByTestId("halo-burst-female-3"));
    expect(onAddSiblingsBatch).toHaveBeenCalledWith(probandId, "female", 3);

    const loomBadges = overlayContainer.querySelectorAll('[data-testid^="couple-loom-badge-"]');
    expect(loomBadges.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(loomBadges[0]!);
    expect(onOpenCoupleLoom).toHaveBeenCalled();

    // Verify prepareSvgForExport strips [data-export-exclude="true"] and spotlight dimming.
    const svg = overlayContainer.querySelector("svg")!;
    const { clone: cleaned } = prepareSvgForExport(svg, withPartner.canvas.nodes);
    expect(cleaned.querySelector('[data-export-exclude="true"]')).toBeNull();
    expect(cleaned.querySelector('[data-spotlight-dimmed="true"]')).toBeNull();

    // Render Studio HUD + Flight Deck in Listen, then Sweep (key "1"), and check a11y.
    const onClearUnasked = vi.fn();
    const onUpdateNode = vi.fn();
    const probandNode = withBatch.nodes.find((n) => n.id === probandId)!;
    const sweep = buildSweepQueue(withBatch);

    const { container: studioContainer, rerender } = render(
      <div>
        <InterviewTopHud
          onUndo={vi.fn()}
          onRedo={vi.fn()}
          canUndo={false}
          canRedo={false}
          canvas={withBatch}
          autoLabels={new Map([[probandId, "II-1"]])}
          selectedId={probandId}
          spotlightOn
          liveAnnouncement=""
          onSelectNode={vi.fn()}
          onToggleSpotlight={vi.fn()}
          onClose={vi.fn()}
        />
        <InterviewFlightDeck
          canvas={withBatch}
          mode="listen"
          selectedNode={probandNode}
          autoLabels={new Map([[probandId, "II-1"]])}
          answeredCount={sweep.answeredCount}
          totalCount={sweep.totalCount}
          activeQuestion={sweep.openQuestions[0] ?? null}
          sweepTargetNode={withBatch.nodes.find((n) => n.id === sweep.openQuestions[0]?.nodeId) ?? null}
          skippedCount={0}
          undoNotice={null}
          canUndo={false}
          onModeChange={vi.fn()}
          onNextQuestion={vi.fn()}
          onUndo={vi.fn()}
          onSelectNode={vi.fn()}
          onUpdateNode={onUpdateNode}
          onUpdateCanvas={vi.fn()}
          onClearUnaskedSiblings={onClearUnasked}
          onAddSibling={vi.fn()}
          onAddChild={vi.fn()}
          onSkipQuestion={vi.fn()}
          onResetSkipped={vi.fn()}
          onOpenAdvanced={vi.fn()}
        />
      </div>,
    );

    const waveBtn = screen.getByTestId("button-clear-unasked-siblings");
    expect(waveBtn.textContent).toContain("Mark 2 sibs unaffected");
    fireEvent.click(waveBtn);
    expect(onClearUnasked).toHaveBeenCalledWith(probandId);
    await checkA11y(studioContainer);

    // Switch to Sweep mode and trigger hotkey "1".
    rerender(
      <InterviewFlightDeck
        canvas={withBatch}
        mode="sweep"
        selectedNode={probandNode}
        autoLabels={new Map([[probandId, "II-1"]])}
        answeredCount={sweep.answeredCount}
        totalCount={sweep.totalCount}
        activeQuestion={sweep.openQuestions[0] ?? null}
        sweepTargetNode={withBatch.nodes.find((n) => n.id === sweep.openQuestions[0]?.nodeId) ?? null}
        skippedCount={0}
        undoNotice={null}
        canUndo={false}
        onModeChange={vi.fn()}
        onNextQuestion={vi.fn()}
        onUndo={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={onUpdateNode}
        onUpdateCanvas={vi.fn()}
        onClearUnaskedSiblings={onClearUnasked}
        onAddSibling={vi.fn()}
        onAddChild={vi.fn()}
        onSkipQuestion={vi.fn()}
        onResetSkipped={vi.fn()}
        onOpenAdvanced={vi.fn()}
      />,
    );
    fireEvent.keyDown(window, { key: "1" });
    expect(onUpdateNode).toHaveBeenCalledTimes(1);
    const [updatedNodeId, updaterFn] = onUpdateNode.mock.calls[0]!;
    expect(updatedNodeId).toBe(probandId);
    const updatedNode = (updaterFn as (node: PedigreeNode) => PedigreeNode)(probandNode);
    expect(updatedNode.type).toBe("male");

    // Render ConsanguinityLoomPopover and check preview + a11y.
    const onPreviewChange = vi.fn();
    const parentIds = base.edges
      .filter((e) => e.type === "parent-child" && e.targetId === probandId)
      .map((e) => e.sourceId);
    const motherNode = base.nodes.find((n) => n.id === parentIds[0])!;
    const fatherNode = base.nodes.find((n) => n.id === parentIds[1])!;
    const { container: loomContainer } = render(
      <ConsanguinityLoomPopover
        open
        canvas={base}
        node={motherNode}
        partner={fatherNode}
        onClose={vi.fn()}
        onUpdateCanvas={vi.fn()}
        onPreviewChange={onPreviewChange}
        onCommitted={vi.fn()}
      />,
    );
    const firstCousinsBtn = screen.getByRole("button", { name: /^First cousins$/i });
    fireEvent.mouseEnter(firstCousinsBtn);
    expect(onPreviewChange).toHaveBeenLastCalledWith(expect.objectContaining({ ok: true, fLabel: "F = 1/16" }));
    await checkA11y(loomContainer);
  });

  it("blocks stray global keyboard 'S' / '1' canvas mutations while Interview Studio Sweep handles skip (H1)", () => {
    const addNode = vi.fn();
    const updateSelectedNode = vi.fn();
    const onSkipQuestion = vi.fn();
    const { canvas, probandId } = seedBaseFamily();
    const sweep = buildSweepQueue(canvas);
    const probandNode = canvas.nodes.find((n) => n.id === probandId)!;
    const spaceHeldRef = { current: false };
    const searchInputRef = { current: null };

    function KeyboardHost() {
      usePedigreeKeyboard({
        deleteSelected: vi.fn(),
        deleteAnnotation: null,
        selectedAnnotationId: null,
        addNode,
        addContextNode: vi.fn(),
        undo: vi.fn(),
        redo: vi.fn(),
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
        spaceHeldRef,
        setSpaceHeld: vi.fn(),
        searchInputRef,
        twinSelectMode: false,
        setTwinSelectMode: vi.fn(),
        clearTwinCandidates: vi.fn(),
        updateSelectedNode,
        selectedNode: probandNode,
        selectedIds: new Set([probandId]),
        canvasNodes: canvas.nodes,
        createCoupleAndChild: vi.fn(),
        createCoupleEdge: vi.fn(),
        createConsanguinityEdge: vi.fn(),
        W: 1200,
        H: 800,
        familyPanelOpen: true,
      });
      return null;
    }

    render(
      <div>
        <KeyboardHost />
        <InterviewFlightDeck
          canvas={canvas}
          mode="sweep"
          selectedNode={probandNode}
          autoLabels={new Map([[probandId, "II:1"]])}
          answeredCount={sweep.answeredCount}
          totalCount={sweep.totalCount}
          activeQuestion={sweep.openQuestions[0] ?? null}
          sweepTargetNode={probandNode}
          skippedCount={0}
          undoNotice={null}
          canUndo={false}
          onModeChange={vi.fn()}
          onNextQuestion={vi.fn()}
          onUndo={vi.fn()}
          onSelectNode={vi.fn()}
          onUpdateNode={vi.fn()}
          onUpdateCanvas={vi.fn()}
          onClearUnaskedSiblings={vi.fn()}
          onAddSibling={vi.fn()}
          onAddChild={vi.fn()}
          onSkipQuestion={onSkipQuestion}
          onResetSkipped={vi.fn()}
          onOpenAdvanced={vi.fn()}
        />
      </div>,
    );

    fireEvent.keyDown(document.body, { key: "s" });
    expect(onSkipQuestion).toHaveBeenCalledWith(sweep.openQuestions[0]!.id);
    expect(addNode).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "1" });
    expect(updateSelectedNode).not.toHaveBeenCalled();
  });

  it("scopes shorthand 'parents 1c' vs '1c' cleanly with partner present and never saves unrecognized text as features (H2, M2)", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const { canvas: withPartner, createdId: partnerId } = addInterviewPartner(base, probandId);

    const parentIds = withPartner.edges
      .filter((e) => e.type === "parent-child" && e.targetId === probandId)
      .map((e) => e.sourceId);
    const isSamePair = (e: { sourceId: string; targetId: string }, a: string, b: string) =>
      (e.sourceId === a && e.targetId === b) || (e.sourceId === b && e.targetId === a);

    const parentsRes = previewInterviewShorthand(withPartner, probandId, "parents 1c");
    expect(parentsRes.hasCommands).toBe(true);
    expect(parentsRes.summary).toContain("×");
    const parentsEdge = parentsRes.nextCanvas.edges.find((e) => isSamePair(e, parentIds[0]!, parentIds[1]!));
    const partnerEdge = parentsRes.nextCanvas.edges.find((e) => isSamePair(e, probandId, partnerId));
    expect(parentsEdge?.type).toBe("consanguinity");
    expect(partnerEdge?.type).toBe("couple");

    const selfRes = previewInterviewShorthand(withPartner, probandId, "1c");
    expect(selfRes.nextCanvas.edges.find((e) => isSamePair(e, probandId, partnerId))?.type).toBe("consanguinity");

    const bogus = parseInterviewShorthand("mother aff, 8 sibs, +Progressive myopia");
    expect(bogus.status).toBe("affected");
    expect(bogus.unrecognized).toEqual(["mother", "8 sibs"]);
    expect(bogus.features.map((f) => f.text)).toEqual(["Progressive myopia"]);
  });

  it("keeps unasked non-placeholder founder '?' per nomenclature, excludes half-siblings from Sibship Wave, and deduplicates Summary loops (M1, M9, L1)", () => {
    // M1: founder parents created by addInterviewSibling start non-placeholder, not_asked in HUD, '?' on canvas
    const soloCanvas = {
      nodes: [makeNode({ id: "solo", proband: true })],
      edges: [],
      annotations: [],
    };
    const withParents = addInterviewSibling(soloCanvas, "solo", "female").canvas;
    const founders = withParents.nodes.filter((n) => n.id.startsWith("fi_f") || n.id.startsWith("fi_m"));
    expect(founders).toHaveLength(2);
    expect(founders.every((f) => !f.isPlaceholder && getInterviewClinicalStatus(f) === "not_asked")).toBe(true);
    const { container: founderSvg } = render(
      <svg>
        <NodeShape
          node={founders[0]!}
          selected={false}
          isLinkSource={false}
          isTwinCandidate={false}
          invalid={false}
          hasEdges
          renderOffsetY={0}
          onClick={NOOP}
          onDragStart={NOOP}
          onContextMenu={NOOP}
          onDoubleClick={NOOP}
          isPlaceholder={false}
        />
      </svg>,
    );
    expect(founderSvg.textContent).toContain("?");

    // M9: half-sibling sharing only Father is excluded from getUnaskedSiblingIds / markUnaskedSiblingsUnaffected
    const { canvas: base, probandId } = seedBaseFamily();
    const { canvas: withFullSis, createdId: fullSisId } = addInterviewSibling(base, probandId, "female");
    const { canvas: withStepMom, createdId: stepMomId } = addInterviewPartner(withFullSis, "father");
    const { canvas: withHalfSib, createdId: halfSibId } = addInterviewChild(withStepMom, "father", "male", stepMomId);
    expect(getUnaskedSiblingIds(withHalfSib, probandId)).toEqual([fullSisId]);
    const waved = markUnaskedSiblingsUnaffected(withHalfSib, probandId);
    expect(waved.updatedIds).toEqual([fullSisId]);
    expect(getInterviewClinicalStatus(waved.canvas.nodes.find((n) => n.id === halfSibId)!)).toBe("not_asked");

    // L1: one first-cousin union with 3 children reports 1 consanguinity loop in Summary
    const { canvas: withPartner, createdId: partnerId } = addInterviewPartner(base, probandId);
    const rel = tryApplyCoupleRelationship(withPartner, probandId, partnerId, "first_cousins", {
      side: "maternal",
    });
    expect(rel.ok).toBe(true);
    let family = rel.canvas;
    for (let i = 0; i < 3; i += 1) {
      family = addInterviewChild(family, probandId, i % 2 === 0 ? "female" : "male", partnerId).canvas;
    }
    const summary = computeInterviewSummary(family, 0);
    expect(summary.consanguinityLoops).toHaveLength(1);
    expect(summary.consanguinityLoops[0]!.fLabel).toBe("F = 1/16");

    render(
      <InterviewFlightDeck
        canvas={family}
        mode="sweep"
        selectedNode={null}
        autoLabels={new Map()}
        answeredCount={5}
        totalCount={5}
        activeQuestion={null}
        sweepTargetNode={null}
        skippedCount={0}
        undoNotice={null}
        canUndo={false}
        onModeChange={vi.fn()}
        onNextQuestion={vi.fn()}
        onUndo={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={vi.fn()}
        onUpdateCanvas={vi.fn()}
        onClearUnaskedSiblings={vi.fn()}
        onAddSibling={vi.fn()}
        onAddChild={vi.fn()}
        onSkipQuestion={vi.fn()}
        onResetSkipped={vi.fn()}
        onOpenAdvanced={vi.fn()}
      />,
    );
    expect(screen.getByTestId("interview-summary-finale")).toBeTruthy();
  });

  it("guards stacked FlightDeck height, keeps Sweep finale ARIA aligned, toggles Arabic on Summary, supports key '5', pauses Spotlight while dragging, and coalesces name typing undo", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const probandNode = base.nodes.find((n) => n.id === probandId)!;
    const onUpdateNode = vi.fn();

    // 1. Stacked FlightDeck (e.g. Risk or Advanced side panel open) never applies min-[1180px]:max-h-full
    const { rerender } = render(
      <InterviewFlightDeck
        sideBySide={false}
        canvas={base}
        mode="sweep"
        selectedNode={probandNode}
        autoLabels={new Map([[probandId, "II-1"]])}
        answeredCount={5}
        totalCount={5}
        activeQuestion={null}
        sweepTargetNode={null}
        skippedCount={0}
        undoNotice={null}
        canUndo={false}
        onModeChange={vi.fn()}
        onNextQuestion={vi.fn()}
        onUndo={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={onUpdateNode}
        onUpdateCanvas={vi.fn()}
        onClearUnaskedSiblings={vi.fn()}
        onAddSibling={vi.fn()}
        onAddChild={vi.fn()}
        onSkipQuestion={vi.fn()}
        onResetSkipped={vi.fn()}
        onOpenAdvanced={vi.fn()}
      />,
    );
    const deck = screen.getByTestId("interview-flight-deck");
    expect(deck.className).not.toContain("min-[1180px]:max-h-full");
    expect(deck.className).toContain("max-h-[45dvh]");

    // WAI-ARIA tabpanel aria-labelledby matches the aria-selected="true" tab on Sweep finale
    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe("interview-tab-sweep");
    expect(screen.getByTestId("tab-family-sweep")).toHaveAttribute("aria-selected", "true");

    // Summary view provides an Arabic toggle directly
    const arToggle = screen.getByRole("button", { name: "العربية" });
    expect(arToggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(arToggle);
    expect(arToggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("مراجعة اتساق المعلومات")).toBeTruthy();

    // 2. Sweep hotkey '5' triggers Done on 5-button sibship question
    const sibQ = buildSweepQueue(base).openQuestions.find((q) => q.kind === "sibship")!;
    rerender(
      <InterviewFlightDeck
        canvas={base}
        mode="sweep"
        selectedNode={probandNode}
        autoLabels={new Map([[probandId, "II-1"]])}
        answeredCount={1}
        totalCount={5}
        activeQuestion={sibQ}
        sweepTargetNode={probandNode}
        skippedCount={0}
        undoNotice={null}
        canUndo={false}
        onModeChange={vi.fn()}
        onNextQuestion={vi.fn()}
        onUndo={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={onUpdateNode}
        onUpdateCanvas={vi.fn()}
        onClearUnaskedSiblings={vi.fn()}
        onAddSibling={vi.fn()}
        onAddChild={vi.fn()}
        onSkipQuestion={vi.fn()}
        onResetSkipped={vi.fn()}
        onOpenAdvanced={vi.fn()}
      />,
    );
    fireEvent.keyDown(window, { key: "5" });
    expect(onUpdateNode).toHaveBeenCalledTimes(1);
    const updatedProband = (onUpdateNode.mock.calls[0]![1] as (n: PedigreeNode) => PedigreeNode)(probandNode);
    expect(updatedProband.interview?.sibsAsked).toBe("done");

    // 3. Name typing bursts coalesce undo history via skipHistory: true after first character
    onUpdateNode.mockClear();
    rerender(
      <InterviewFlightDeck
        canvas={base}
        mode="listen"
        selectedNode={probandNode}
        autoLabels={new Map([[probandId, "II-1"]])}
        answeredCount={1}
        totalCount={5}
        activeQuestion={null}
        sweepTargetNode={null}
        skippedCount={0}
        undoNotice={null}
        canUndo={false}
        onModeChange={vi.fn()}
        onNextQuestion={vi.fn()}
        onUndo={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={onUpdateNode}
        onUpdateCanvas={vi.fn()}
        onClearUnaskedSiblings={vi.fn()}
        onAddSibling={vi.fn()}
        onAddChild={vi.fn()}
        onSkipQuestion={vi.fn()}
        onResetSkipped={vi.fn()}
        onOpenAdvanced={vi.fn()}
      />,
    );
    const nameInput = screen.getByLabelText("Person name or label");
    fireEvent.change(nameInput, { target: { value: "S" } });
    fireEvent.change(nameInput, { target: { value: "Sa" } });
    fireEvent.change(nameInput, { target: { value: "Sar" } });
    expect(onUpdateNode.mock.calls[0]![2]).toBeUndefined();
    expect(onUpdateNode.mock.calls[1]![2]).toEqual({ skipHistory: true });
    expect(onUpdateNode.mock.calls[2]![2]).toEqual({ skipHistory: true });

    // 4. Spotlight camera does not dispatch viewBox updates while dragging
    const dispatch = vi.fn();
    function SpotlightHost({ isDragging, x }: { isDragging: boolean; x: number }) {
      const movedCanvas = {
        ...base,
        nodes: base.nodes.map((n) => (n.id === probandId ? { ...n, x } : n)),
      };
      useInterviewSpotlightCamera({
        enabled: true,
        spotlightOn: true,
        isDragging,
        mode: "listen",
        canvas: movedCanvas,
        focusNodeId: probandId,
        viewBox: { x: 0, y: 0, zoom: 1 },
        vbW: 1400,
        vbH: 900,
        dispatch,
      });
      return null;
    }
    const { rerender: rerenderSpot } = render(<SpotlightHost isDragging={false} x={probandNode.x} />);
    dispatch.mockClear();
    rerenderSpot(<SpotlightHost isDragging={true} x={probandNode.x + 50} />);
    rerenderSpot(<SpotlightHost isDragging={true} x={probandNode.x + 90} />);
    expect(dispatch).not.toHaveBeenCalled();

    // 5. ConsanguinityLoomPopover exposes description via aria-describedby and restores opener focus on close
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();
    const motherNode = base.nodes.find((n) => n.id === "mother")!;
    const fatherNode = base.nodes.find((n) => n.id === "father")!;
    const { unmount: unmountLoom } = render(
      <ConsanguinityLoomPopover
        open
        canvas={base}
        node={motherNode}
        partner={fatherNode}
        onClose={vi.fn()}
        onUpdateCanvas={vi.fn()}
        onPreviewChange={vi.fn()}
        onCommitted={vi.fn()}
      />,
    );
    const fcBtn = screen.getByRole("button", { name: /^First cousins$/i });
    const descId = fcBtn.getAttribute("aria-describedby");
    expect(descId).toBeTruthy();
    expect(document.getElementById(descId!)?.textContent).toContain("F = 1/16");
    unmountLoom();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});

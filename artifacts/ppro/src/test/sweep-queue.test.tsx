import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { FamilyInterviewPanel } from "@/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { addInterviewSibling } from "@/features/pedigree-editor/utils/interview-mutations";
import { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";

describe("Sweep queue & SweepCard (Task 7.1)", () => {
  it("orders 1st-degree -> 2nd-degree questions on a freshly seeded 7-node base family", () => {
    const { canvas } = seedBaseFamily();
    const queue = buildSweepQueue(canvas);

    expect(queue.totalCount).toBeGreaterThanOrEqual(13);
    expect(queue.answeredCount).toBe(0);

    const kinds = queue.openQuestions.map((q) => `${q.degree}:${q.nodeId}:${q.kind}`);
    const idxProbandSex = kinds.indexOf("1:proband:sex");
    const idxMotherStatus = kinds.indexOf("1:mother:status");
    const idxFatherStatus = kinds.indexOf("1:father:status");
    const idxSibship = kinds.indexOf("1:proband:sibship");
    const idxChildren = kinds.indexOf("1:proband:children");
    const idxMgm = kinds.indexOf("2:mgm:status");
    const idxMatAunts = kinds.indexOf("2:mother:sibship");

    expect(idxProbandSex).toBeGreaterThanOrEqual(0);
    expect(idxMotherStatus).toBeGreaterThan(idxProbandSex);
    expect(idxFatherStatus).toBeGreaterThan(idxMotherStatus);
    expect(idxSibship).toBeGreaterThan(idxFatherStatus);
    expect(idxChildren).toBeGreaterThan(idxSibship);
    expect(idxMgm).toBeGreaterThan(idxChildren);
    expect(idxMatAunts).toBeGreaterThan(idxMgm);
  });

  it("removes Mother's questions when answered during Listen and handles sibsAsked none/unknown", () => {
    const { canvas } = seedBaseFamily();
    const initial = buildSweepQueue(canvas);

    const answeredCanvas: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => {
        if (n.id === "mother") {
          return { ...n, isPlaceholder: false, affected: true, age: "56", interview: { statusUnknown: false } };
        }
        if (n.id === "proband") {
          return { ...n, interview: { ...n.interview, sibsAsked: "none" } };
        }
        return n;
      }),
    };

    const next = buildSweepQueue(answeredCanvas);
    expect(next.openQuestions.some((q) => q.nodeId === "mother" && (q.kind === "status" || q.kind === "age"))).toBe(
      false,
    );
    expect(next.openQuestions.some((q) => q.nodeId === "proband" && q.kind === "sibship")).toBe(false);
    expect(next.answeredCount).toBe(initial.answeredCount + 3);
  });

  it("queues 2nd-degree nieces/nephews for adult siblings and 3rd-degree cousins for aunts/uncles", () => {
    const { canvas: base } = seedBaseFamily();
    const withSib = addInterviewSibling(base, "proband", "female");
    const withAdultSib: CanvasData = {
      ...withSib.canvas,
      nodes: withSib.canvas.nodes.map((n) => (n.id === withSib.createdId ? { ...n, age: "28" } : n)),
    };
    const withAunt = addInterviewSibling(withAdultSib, "mother", "female");

    const queue = buildSweepQueue(withAunt.canvas);
    expect(
      queue.openQuestions.some((q) => q.degree === 2 && q.nodeId === withSib.createdId && q.kind === "children"),
    ).toBe(true);
    expect(
      queue.openQuestions.some(
        (q) => q.degree === 3 && q.nodeId === withAunt.createdId && q.kind === "children" && /cousin/i.test(q.prompt),
      ),
    ).toBe(true);
  });

  it("preserves Listen answers when switching to Sweep and advances on one-tap buttons", () => {
    function SweepHarness() {
      const [canvas, setCanvas] = useState<CanvasData>(() => seedBaseFamily().canvas);
      const [mode, setMode] = useState<"listen" | "sweep">("listen");
      const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(["proband"]));
      return (
        <FamilyInterviewPanel
          open
          mode={mode}
          width={360}
          onResizeMouseDown={vi.fn()}
          onModeChange={setMode}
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
          onAddSibling={(sourceId, sex) => {
            const res = addInterviewSibling(canvas, sourceId, sex);
            setCanvas(res.canvas);
          }}
        />
      );
    }

    render(<SweepHarness />);
    expect(screen.getByTestId("family-sweep-progress").textContent).toMatch(/^0 of \d+ asked$/);

    // Jump to sweep via Next question button
    fireEvent.click(screen.getByTestId("button-next-question"));
    expect(screen.getByTestId("sweep-card")).toBeTruthy();

    // First question is Proband sex -> click Female
    fireEvent.click(screen.getByTestId("sweep-answer-female"));
    expect(screen.getByTestId("family-sweep-progress").textContent).toMatch(/^1 of \d+ asked$/);

    // Next is Proband status -> click Skip
    const beforeSkip = screen.getByTestId("sweep-question-title").textContent;
    fireEvent.click(screen.getByTestId("sweep-action-skip"));
    const afterSkip = screen.getByTestId("sweep-question-title").textContent;
    expect(afterSkip).not.toBe(beforeSkip);
  });

  it("requires at least one digit or ageUnknown for age questions to count as answered", () => {
    const { canvas } = seedBaseFamily();
    const withEmptyAndUnitOnly: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => {
        if (n.id === "proband") return { ...n, age: "~" };
        if (n.id === "mother") return { ...n, isPlaceholder: false, age: "d. " };
        if (n.id === "father") return { ...n, isPlaceholder: false, age: "y" };
        return n;
      }),
    };
    const q1 = buildSweepQueue(withEmptyAndUnitOnly);
    expect(q1.openQuestions.some((q) => q.id === "age:proband")).toBe(true);
    expect(q1.openQuestions.some((q) => q.id === "age:mother")).toBe(true);
    expect(q1.openQuestions.some((q) => q.id === "age:father")).toBe(true);

    const withDigitsAndUnknown: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => {
        if (n.id === "proband") return { ...n, age: "32" };
        if (n.id === "mother") return { ...n, isPlaceholder: false, age: "", interview: { ageUnknown: true } };
        return n;
      }),
    };
    const q2 = buildSweepQueue(withDigitsAndUnknown);
    expect(q2.openQuestions.some((q) => q.id === "age:proband")).toBe(false);
    expect(q2.openQuestions.some((q) => q.id === "age:mother")).toBe(false);
  });

  it("treats interview.sexUnknown as answered for unknown-sex proband and sets it on Don't know", () => {
    const { canvas } = seedBaseFamily();
    const initial = buildSweepQueue(canvas);
    expect(initial.openQuestions.some((q) => q.id === "sex:proband")).toBe(true);

    const answeredSexCanvas: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) =>
        n.id === "proband" ? { ...n, type: "unknown", interview: { ...n.interview, sexUnknown: true } } : n,
      ),
    };
    const next = buildSweepQueue(answeredSexCanvas);
    expect(next.openQuestions.some((q) => q.id === "sex:proband")).toBe(false);

    function SexHarness() {
      const [stateCanvas, setStateCanvas] = useState<CanvasData>(() => seedBaseFamily().canvas);
      return (
        <div>
          <span data-testid="sex-unknown-val">
            {String(stateCanvas.nodes.find((n) => n.id === "proband")?.interview?.sexUnknown)}
          </span>
          <FamilyInterviewPanel
            open
            mode="sweep"
            width={360}
            onResizeMouseDown={vi.fn()}
            onModeChange={vi.fn()}
            onClose={vi.fn()}
            onOpenAdvanced={vi.fn()}
            selectedCount={1}
            canvas={stateCanvas}
            nodes={stateCanvas.nodes}
            selectedIds={new Set(["proband"])}
            onSelectNode={vi.fn()}
            onUpdateNode={(nodeId, updater) =>
              setStateCanvas((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
              }))
            }
          />
        </div>
      );
    }

    render(<SexHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Don't know" }));
    expect(screen.getByTestId("sex-unknown-val").textContent).toBe("true");
    expect(screen.getByTestId("sweep-question-title").textContent).not.toMatch(/biological sex/i);
  });
});

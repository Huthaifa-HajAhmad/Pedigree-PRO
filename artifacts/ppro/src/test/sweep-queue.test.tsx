import { render, screen, fireEvent, within } from "@testing-library/react";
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

  it("does not clear statusUnknown when clicking Deceased in SweepCard", () => {
    const { canvas } = seedBaseFamily();
    const initialCanvas: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => (n.id === "proband" ? { ...n, type: "female" } : n)),
    };

    function StatusHarness() {
      const [stateCanvas, setStateCanvas] = useState<CanvasData>(initialCanvas);
      const proband = stateCanvas.nodes.find((n) => n.id === "proband")!;
      return (
        <div>
          <span data-testid="proband-deceased">{String(proband.deceased)}</span>
          <span data-testid="proband-status-unknown">{String(proband.interview?.statusUnknown)}</span>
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

    render(<StatusHarness />);
    expect(screen.getByTestId("sweep-question-title").textContent).toMatch(/Proband · clinical status/i);

    const sweepCard = screen.getByTestId("sweep-card");
    fireEvent.click(within(sweepCard).getByRole("button", { name: "† Deceased" }));
    expect(screen.getByTestId("proband-deceased").textContent).toBe("true");
    expect(screen.getByTestId("proband-status-unknown").textContent).toBe("undefined");
    // Clinical status question must stay open because Deceased does not specify affected/unaffected
    expect(screen.getByTestId("sweep-question-title").textContent).toMatch(/Proband · clinical status/i);

    fireEvent.click(within(sweepCard).getByRole("button", { name: "Unaffected" }));
    expect(screen.getByTestId("proband-status-unknown").textContent).toBe("false");
    expect(screen.getByTestId("sweep-question-title").textContent).not.toMatch(/Proband · clinical status/i);
  });

  it("de-duplicates sweep question IDs when the same person is reached via two relations, keeping the first", () => {
    const sharedCanvas: CanvasData = {
      nodes: [
        {
          id: "proband",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Proband",
          age: "25",
          x: 200,
          y: 240,
        },
        {
          id: "mother",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Mother",
          age: "50",
          x: 150,
          y: 120,
        },
        {
          id: "father",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Father",
          age: "52",
          x: 250,
          y: 120,
        },
        {
          id: "shared_gm",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "",
          age: "",
          x: 200,
          y: 0,
        },
      ],
      edges: [
        { id: "e_m", type: "parent-child", sourceId: "mother", targetId: "proband" },
        { id: "e_f", type: "parent-child", sourceId: "father", targetId: "proband" },
        { id: "e_mgm", type: "parent-child", sourceId: "shared_gm", targetId: "mother" },
        { id: "e_pgm", type: "parent-child", sourceId: "shared_gm", targetId: "father" },
      ],
      annotations: [],
    };

    const queue = buildSweepQueue(sharedCanvas);
    const ids = queue.openQuestions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const sharedGpQuestions = queue.openQuestions.filter((q) => q.id === "status:shared_gm");
    expect(sharedGpQuestions).toHaveLength(1);
    expect(sharedGpQuestions[0]!.title).toBe("Maternal GM");
  });

  it("applies the same childrenAsked rule to 2nd- and 3rd-degree children questions as 1st-degree", () => {
    const { canvas: base } = seedBaseFamily();
    const withSib = addInterviewSibling(base, "proband", "female");
    const withAunt = addInterviewSibling(withSib.canvas, "mother", "female");
    const withChild = {
      ...withAunt.canvas,
      nodes: [
        ...withAunt.canvas.nodes.map((n) => {
          if (n.id === withSib.createdId) return { ...n, age: "28" };
          return n;
        }),
        {
          id: "adult_child",
          type: "female" as const,
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Adult Child",
          age: "22",
          x: 200,
          y: 360,
        },
        {
          id: "cousin_1",
          type: "male" as const,
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "Cousin",
          age: "10",
          x: 500,
          y: 240,
        },
      ],
      edges: [
        ...withAunt.canvas.edges,
        { id: "pc_adult_child", type: "parent-child" as const, sourceId: "proband", targetId: "adult_child" },
        { id: "pc_cousin", type: "parent-child" as const, sourceId: withAunt.createdId, targetId: "cousin_1" },
      ],
    };

    // Aunt already has 1 cousin recorded, but childrenAsked is unset -> still asks cousins question (same as 1st degree)
    const beforeAsked = buildSweepQueue(withChild);
    expect(beforeAsked.openQuestions.some((q) => q.id === `children:${withSib.createdId}`)).toBe(true);
    expect(beforeAsked.openQuestions.some((q) => q.id === `children:${withAunt.createdId}`)).toBe(true);
    expect(beforeAsked.openQuestions.some((q) => q.id === "children:adult_child")).toBe(true);

    // Once childrenAsked is set ("done" / "none" / "unknown"), 2nd & 3rd degree children questions are omitted
    const afterAsked: CanvasData = {
      ...withChild,
      nodes: withChild.nodes.map((n) => {
        if (n.id === withSib.createdId) return { ...n, interview: { ...n.interview, childrenAsked: "none" } };
        if (n.id === withAunt.createdId) return { ...n, interview: { ...n.interview, childrenAsked: "done" } };
        if (n.id === "adult_child") return { ...n, interview: { ...n.interview, childrenAsked: "unknown" } };
        return n;
      }),
    };
    const afterQueue = buildSweepQueue(afterAsked);
    expect(afterQueue.openQuestions.some((q) => q.id === `children:${withSib.createdId}`)).toBe(false);
    expect(afterQueue.openQuestions.some((q) => q.id === `children:${withAunt.createdId}`)).toBe(false);
    expect(afterQueue.openQuestions.some((q) => q.id === "children:adult_child")).toBe(false);
  });
});

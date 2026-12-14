import { render, screen, fireEvent, within } from "@testing-library/react";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { FamilyInterviewPanel } from "@/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { addInterviewChild, addInterviewSibling } from "@/features/pedigree-editor/utils/interview-mutations";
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

  it("keeps Maternal GM status question open after tapping Deceased first, and sets aria-pressed", () => {
    const { canvas } = seedBaseFamily();
    // Mark 1st-degree questions answered so Sweep lands on 2nd-degree Maternal GM (still a fresh placeholder)
    const readyForMgm: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => {
        if (n.id === "proband") {
          return {
            ...n,
            type: "female",
            age: "30",
            interview: { statusUnknown: false, statusAsked: true, sibsAsked: "none", childrenAsked: "none" },
          };
        }
        if (n.id === "mother" || n.id === "father") {
          return { ...n, isPlaceholder: false, age: "60", interview: { statusUnknown: false, statusAsked: true } };
        }
        return n;
      }),
    };

    function MgmHarness() {
      const [stateCanvas, setStateCanvas] = useState<CanvasData>(readyForMgm);
      const mgm = stateCanvas.nodes.find((n) => n.id === "mgm")!;
      return (
        <div>
          <span data-testid="mgm-placeholder">{String(mgm.isPlaceholder)}</span>
          <span data-testid="mgm-deceased">{String(mgm.deceased)}</span>
          <span data-testid="mgm-status-asked">{String(mgm.interview?.statusAsked)}</span>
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
            selectedIds={new Set(["mgm"])}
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

    render(<MgmHarness />);
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Maternal GM");
    const sweepCard = screen.getByTestId("sweep-card");
    const deceasedBtn = within(sweepCard).getByRole("button", { name: "† Deceased" });
    expect(deceasedBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(deceasedBtn);
    expect(screen.getByTestId("mgm-placeholder").textContent).toBe("false");
    expect(screen.getByTestId("mgm-deceased").textContent).toBe("true");
    expect(screen.getByTestId("mgm-status-asked").textContent).toBe("undefined");
    expect(within(sweepCard).getByRole("button", { name: "† Deceased" })).toHaveAttribute("aria-pressed", "true");
    // Clinical status question for Maternal GM must remain open so the clinician can still tap Affected
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Maternal GM");

    fireEvent.click(within(sweepCard).getByRole("button", { name: "Affected" }));
    expect(screen.getByTestId("mgm-status-asked").textContent).toBe("true");
    expect(screen.getByTestId("sweep-question-title").textContent).not.toBe("Maternal GM");
  });

  it("keeps Mother status open when promoted by adding a sibling, and keeps auto-created founder parents open", () => {
    const { canvas: base } = seedBaseFamily();
    const withSib = addInterviewSibling(base, "proband", "female");
    const mother = withSib.canvas.nodes.find((n) => n.id === "mother")!;
    expect(mother.isPlaceholder).toBe(false);
    expect(mother.interview?.statusUnknown).toBe(true);

    const sibQueue = buildSweepQueue(withSib.canvas);
    expect(sibQueue.openQuestions.some((q) => q.id === "status:mother" && q.title === "Mother · clinical status")).toBe(
      true,
    );

    // Adding a sibling to a founder (pgf) auto-creates real parents with statusUnknown: true -> must still be asked
    const withFounderParents = addInterviewSibling(base, "pgf", "male");
    const founderParentIds = withFounderParents.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === "pgf")
      .map((e) => e.sourceId);
    expect(founderParentIds).toHaveLength(2);
    for (const pid of founderParentIds) {
      const pNode = withFounderParents.canvas.nodes.find((n) => n.id === pid)!;
      expect(pNode.isPlaceholder).toBe(false);
      expect(pNode.interview?.statusUnknown).toBe(true);
    }

    // Point proband to pgf temporarily via a minimal founder canvas to verify buildSweepQueue asks about auto-created parents
    const founderCanvas: CanvasData = {
      nodes: [
        {
          id: "founder",
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: true,
          label: "Founder",
          age: "40",
          x: 200,
          y: 240,
        },
      ],
      edges: [],
      annotations: [],
    };
    const founderWithSib = addInterviewSibling(founderCanvas, "founder", "female");
    const parentIds = founderWithSib.canvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === "founder")
      .map((e) => e.sourceId);
    expect(parentIds).toHaveLength(2);
    const founderQueue = buildSweepQueue(founderWithSib.canvas);
    for (const pid of parentIds) {
      expect(founderQueue.openQuestions.some((q) => q.id === `status:${pid}`)).toBe(true);
    }
  });

  it("marks statusAsked and closes status question on Affected/Unaffected/Unknown in Sweep and Listen", () => {
    // Sweep Unknown
    const { canvas } = seedBaseFamily();
    const probandOnlyOpen: CanvasData = {
      ...canvas,
      nodes: canvas.nodes.map((n) => (n.id === "proband" ? { ...n, type: "female" } : n)),
    };

    function SweepUnknownHarness() {
      const [stateCanvas, setStateCanvas] = useState<CanvasData>(probandOnlyOpen);
      const proband = stateCanvas.nodes.find((n) => n.id === "proband")!;
      return (
        <div>
          <span data-testid="sw-asked">{String(proband.interview?.statusAsked)}</span>
          <span data-testid="sw-unk">{String(proband.interview?.statusUnknown)}</span>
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

    const sweepRender = render(<SweepUnknownHarness />);
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Proband · clinical status");
    fireEvent.click(within(screen.getByTestId("sweep-card")).getByRole("button", { name: "Unknown" }));
    expect(screen.getByTestId("sw-asked").textContent).toBe("true");
    expect(screen.getByTestId("sw-unk").textContent).toBe("true");
    expect(screen.getByTestId("sweep-question-title").textContent).not.toBe("Proband · clinical status");
    sweepRender.unmount();

    // Listen Affected and Unknown
    let listenCanvas = probandOnlyOpen;
    function ListenStatusHarness() {
      const [stateCanvas, setStateCanvas] = useState<CanvasData>(probandOnlyOpen);
      const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(["proband"]));
      listenCanvas = stateCanvas;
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
          canvas={stateCanvas}
          nodes={stateCanvas.nodes}
          selectedIds={selectedIds}
          onSelectNode={(id) => setSelectedIds(new Set([id]))}
          onUpdateNode={(nodeId, updater) =>
            setStateCanvas((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
            }))
          }
        />
      );
    }

    render(<ListenStatusHarness />);
    const statusGroup = screen.getByRole("group", { name: "Clinical status" });
    fireEvent.click(within(statusGroup).getByRole("button", { name: "Unknown" }));
    expect(listenCanvas.nodes.find((n) => n.id === "proband")?.interview?.statusAsked).toBe(true);
    expect(buildSweepQueue(listenCanvas).openQuestions.some((q) => q.id === "status:proband")).toBe(false);

    // Toggle Unknown back off -> Unaffected, still statusAsked: true
    fireEvent.click(within(statusGroup).getByRole("button", { name: "Unknown" }));
    expect(listenCanvas.nodes.find((n) => n.id === "proband")?.interview?.statusUnknown).toBe(false);
    expect(listenCanvas.nodes.find((n) => n.id === "proband")?.interview?.statusAsked).toBe(true);
    expect(buildSweepQueue(listenCanvas).openQuestions.some((q) => q.id === "status:proband")).toBe(false);

    // Select Mother (seeded with statusUnknown: true, statusAsked: undefined) and tap Affected in Listen
    fireEvent.click(screen.getByTestId("family-row-mother"));
    const motherGroup = screen.getByRole("group", { name: "Clinical status" });
    fireEvent.click(within(motherGroup).getByRole("button", { name: "Affected" }));
    expect(listenCanvas.nodes.find((n) => n.id === "mother")?.affected).toBe(true);
    expect(listenCanvas.nodes.find((n) => n.id === "mother")?.interview?.statusAsked).toBe(true);
    expect(buildSweepQueue(listenCanvas).openQuestions.some((q) => q.id === "status:mother")).toBe(false);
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

  it("hides 'None (0)' on sibship when siblings exist and on children when children exist", () => {
    const { canvas: base } = seedBaseFamily();
    // 1. Sibship without existing siblings -> None (0) is visible
    const noSibCanvas: CanvasData = {
      ...base,
      nodes: base.nodes.map((n) => {
        if (n.id === "proband")
          return { ...n, type: "female", age: "30", interview: { statusUnknown: false, statusAsked: true } };
        if (n.id === "mother" || n.id === "father") {
          return { ...n, isPlaceholder: false, age: "60", interview: { statusUnknown: false, statusAsked: true } };
        }
        return n;
      }),
    };
    const r0 = render(
      <FamilyInterviewPanel
        open
        mode="sweep"
        width={360}
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={vi.fn()}
        onOpenAdvanced={vi.fn()}
        selectedCount={1}
        canvas={noSibCanvas}
        nodes={noSibCanvas.nodes}
        selectedIds={new Set(["proband"])}
        onSelectNode={vi.fn()}
      />,
    );
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Proband's siblings");
    expect(within(screen.getByTestId("sweep-card")).getByRole("button", { name: "None (0)" })).toBeInTheDocument();
    r0.unmount();

    // 2. Sibship with existing sibling -> None (0) is hidden
    const withSib = addInterviewSibling(noSibCanvas, "proband", "female");
    const sibAnsweredCanvas: CanvasData = {
      ...withSib.canvas,
      nodes: withSib.canvas.nodes.map((n) =>
        n.id === withSib.createdId ? { ...n, age: "28", interview: { statusUnknown: false, statusAsked: true } } : n,
      ),
    };
    const r1 = render(
      <FamilyInterviewPanel
        open
        mode="sweep"
        width={360}
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={vi.fn()}
        onOpenAdvanced={vi.fn()}
        selectedCount={1}
        canvas={sibAnsweredCanvas}
        nodes={sibAnsweredCanvas.nodes}
        selectedIds={new Set(["proband"])}
        onSelectNode={vi.fn()}
      />,
    );
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Proband's siblings");
    expect(within(screen.getByTestId("sweep-card")).queryByRole("button", { name: "None (0)" })).toBeNull();
    r1.unmount();

    // 3. Children with existing child -> None (0) is hidden
    const withChild = addInterviewChild(noSibCanvas, "proband", "male");
    const childReadyCanvas: CanvasData = {
      ...withChild.canvas,
      nodes: withChild.canvas.nodes.map((n) =>
        n.id === "proband" ? { ...n, interview: { ...n.interview, sibsAsked: "none" } } : n,
      ),
    };
    render(
      <FamilyInterviewPanel
        open
        mode="sweep"
        width={360}
        onResizeMouseDown={vi.fn()}
        onModeChange={vi.fn()}
        onClose={vi.fn()}
        onOpenAdvanced={vi.fn()}
        selectedCount={1}
        canvas={childReadyCanvas}
        nodes={childReadyCanvas.nodes}
        selectedIds={new Set(["proband"])}
        onSelectNode={vi.fn()}
      />,
    );
    expect(screen.getByTestId("sweep-question-title").textContent).toBe("Proband's children");
    expect(within(screen.getByTestId("sweep-card")).queryByRole("button", { name: "None (0)" })).toBeNull();
  });
});

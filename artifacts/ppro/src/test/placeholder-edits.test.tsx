import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { UnaskedRelativesNote } from "@/features/pedigree-editor/overlay/UnaskedRelativesNote";
import { BulkSelectionSection } from "@/features/pedigree-editor/panels/properties/BulkSelectionSection";
import { clinicalStatusOf, clinicalStatusUpdate } from "@/features/pedigree-editor/panels/properties/clinical-status";
import { bakeLabels } from "@/features/pedigree-editor/utils/bake-labels";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { removeUnaskedRelatives } from "@/features/pedigree-editor/utils/placeholder-edits";
import { stripPlaceholders } from "@/lib/placeholderFilter";

const seeded = () => ({ ...INITIAL_STATE, canvas: seedBaseFamily().canvas });

const edit = (updater: (canvas: CanvasData) => CanvasData, state = seeded()) =>
  pedigreeEditorReducer(state, { type: "UPDATE_CANVAS", updater });

const change = (id: string, updates: Partial<PedigreeNode>) => (canvas: CanvasData) => ({
  ...canvas,
  nodes: canvas.nodes.map((n) => (n.id === id ? { ...n, ...updates } : n)),
});

const unasked = (canvas: CanvasData) =>
  canvas.nodes
    .filter((n) => n.isPlaceholder)
    .map((n) => n.id)
    .sort();

const ALL = ["father", "mgf", "mgm", "mother", "pgf", "pgm"];
const without = (...ids: string[]) => ALL.filter((id) => !ids.includes(id));

describe("editing a relative the interview has not asked about", () => {
  it.each<[string, Partial<PedigreeNode>]>([
    ["affected", { affected: true }],
    ["deceased", { deceased: true }],
    ["age", { age: "62" }],
    ["sex", { type: "unknown" }],
    ["name", { label: "Father, 62" }],
    ["genotype", { genotype: "+/-" }],
  ])("records them when their %s changes, so exports and risk include them", (_field, updates) => {
    const { canvas } = edit(change("father", updates));
    expect(unasked(canvas)).toEqual(without("father"));
    expect(stripPlaceholders(canvas.nodes, canvas.edges).nodes.map((n) => n.id)).toContain("father");
  });

  it("also records the people between them and the proband", () => {
    expect(unasked(edit(change("mgm", { affected: true })).canvas)).toEqual(without("mgm", "mother"));
  });

  it.each<[string, Partial<PedigreeNode>]>([
    ["moved", { x: 999, y: 999 }],
    ["pinned", { pinned: true }],
  ])("does not record someone who is only %s", (_action, updates) => {
    expect(unasked(edit(change("father", updates)).canvas)).toEqual(ALL);
  });

  it("records a couple when their relationship changes", () => {
    const { canvas } = edit((c) => ({
      ...c,
      edges: c.edges.map((e) => (e.id === "base_c_pf" ? ({ ...e, type: "divorced" } as typeof e) : e)),
    }));
    expect(unasked(canvas)).toEqual(without("father", "mother"));
  });

  it("goes back to not asked after an undo", () => {
    const after = edit(change("father", { affected: true }));
    expect(unasked(pedigreeEditorReducer(after, { type: "UNDO" }).canvas)).toEqual(ALL);
  });

  it("leaves a newly started interview as it is", () => {
    expect(unasked(edit(() => seedBaseFamily().canvas, INITIAL_STATE as never).canvas)).toEqual(ALL);
  });
});

describe("information attached to an unasked relative", () => {
  const note = { id: "a1", nodeId: "father", text: "Seen abroad" } as CanvasData["annotations"][number];
  const drawn = (id: string): PedigreeNode => ({ ...seedBaseFamily().canvas.nodes[0]!, id, isPlaceholder: false });
  const addUnaskedChild = () => {
    const state = seeded();
    const aunt = { ...drawn("aunt"), isPlaceholder: true };
    const line = { id: "pgf-aunt", type: "parent-child" as const, sourceId: "pgf", targetId: "aunt" };
    return {
      ...state,
      canvas: { ...state.canvas, nodes: [...state.canvas.nodes, aunt], edges: [...state.canvas.edges, line] },
    };
  };

  it("records them when a note is added", () => {
    const { canvas } = edit((c) => ({ ...c, annotations: [note] }));
    expect(unasked(canvas)).toEqual(without("father"));
  });

  it("does not record them when an existing note only moves", () => {
    const state = seeded();
    const start = { ...state, canvas: { ...state.canvas, annotations: [note] } };
    const { canvas } = edit((c) => ({ ...c, annotations: [{ ...note, offsetX: 12 }] }), start);
    expect(unasked(canvas)).toEqual(ALL);
  });

  it("records an unasked aunt when a child is drawn for her, so exports keep the child's parent", () => {
    const { canvas } = edit(
      (c) => ({
        ...c,
        nodes: [...c.nodes, drawn("cousin")],
        edges: [...c.edges, { id: "aunt-cousin", type: "parent-child", sourceId: "aunt", targetId: "cousin" }],
      }),
      addUnaskedChild(),
    );
    expect(unasked(canvas)).not.toContain("aunt");
  });

  it("does not record anyone when another unasked relative is drawn beside them", () => {
    const added = addUnaskedChild();
    const before = { ...added, canvas: { ...added.canvas, edges: added.canvas.edges.slice(0, -1) } };
    const { canvas } = edit((c) => ({ ...c, edges: added.canvas.edges }), before);
    expect(unasked(canvas)).toEqual([...ALL, "aunt"].sort());
  });

  it("records someone who is marked as a twin", () => {
    const { canvas } = edit(
      (c) => ({
        ...c,
        edges: c.edges.map((e) => (e.type === "parent-child" && e.targetId === "aunt" ? { ...e, twinGroup: "t1" } : e)),
      }),
      addUnaskedChild(),
    );
    expect(unasked(canvas)).not.toContain("aunt");
  });
});

describe("status changes made outside the side panel", () => {
  const interviewOf = (canvas: CanvasData) => canvas.nodes.find((n) => n.id === "father")!.interview;

  it.each([{ carrier: true }, { affected: true }])("counts %o as an answer to the status question", (updates) => {
    expect(interviewOf(edit(change("father", updates)).canvas)).toMatchObject({
      statusUnknown: false,
      statusAsked: true,
    });
  });

  it("stays known when Affected is switched on and off again", () => {
    const on = edit(change("father", { affected: true }));
    expect(interviewOf(edit(change("father", { affected: false }), on).canvas)?.statusUnknown).toBe(false);
  });

  it("keeps Unknown when the interview itself chooses it", () => {
    const on = edit(change("father", { affected: true }));
    const unknown = { affected: false, interview: { statusUnknown: true, statusAsked: true } };
    expect(interviewOf(edit(change("father", unknown), on).canvas)?.statusUnknown).toBe(true);
  });

  it("does not treat other edits as a status answer", () => {
    expect(interviewOf(edit(change("father", { age: "62" })).canvas)?.statusUnknown).toBe(true);
  });
});

describe("writing the automatic labels into the chart", () => {
  it.each([true, false])("leaves unasked relatives alone (only empty labels: %s)", (onlyEmpty) => {
    const before = seeded().canvas;
    const { canvas } = edit((c) => bakeLabels(c, { onlyEmpty }));
    expect(unasked(canvas)).toEqual(ALL);
    const father = (c: CanvasData) => c.nodes.find((n) => n.id === "father")?.label;
    expect(father(canvas)).toBe(father(before));
  });
});

describe("status of several selected people", () => {
  it("shows no common status for unknown plus unaffected, and answers for each person", () => {
    const father = seedBaseFamily().canvas.nodes.find((n) => n.id === "father")!;
    const known: PedigreeNode = { ...father, id: "known", isPlaceholder: false, interview: undefined };
    const onBulkUpdate = vi.fn();
    render(
      <BulkSelectionSection
        selectedIds={new Set(["father", "known"])}
        canvasNodes={[father, known]}
        canvasEdges={[]}
        onBulkUpdate={onBulkUpdate}
        onDeleteSelected={vi.fn()}
        onAlignSelected={vi.fn()}
        onDistributeSelected={vi.fn()}
      />,
    );
    const unaffected = screen.getByRole("button", { name: "Unaffected" });
    expect(unaffected).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(unaffected);
    const update = onBulkUpdate.mock.calls[0]![0] as (node: PedigreeNode) => Partial<PedigreeNode>;
    expect(update(father).interview).toMatchObject({ statusUnknown: false });
    expect(update(known)).not.toHaveProperty("interview");
  });
});

describe("clinical status in the side panel", () => {
  const father = seedBaseFamily().canvas.nodes.find((n) => n.id === "father")!;

  it("does not show an unknown status as unaffected", () => {
    expect(clinicalStatusOf(father)).toBe("unknown");
  });

  it("records Unaffected as an answer, so risk no longer treats the status as unknown", () => {
    const { canvas } = edit(change("father", clinicalStatusUpdate(father, "unaffected")));
    const after = canvas.nodes.find((n) => n.id === "father")!;
    expect(clinicalStatusOf(after)).toBe("unaffected");
    expect(after.isPlaceholder).toBe(false);
    expect(after.interview).toMatchObject({ statusUnknown: false, statusAsked: true });
  });

  it("adds no interview data to people drawn by hand", () => {
    const { interview: _interview, ...drawn } = father;
    expect(clinicalStatusUpdate(drawn, "affected")).not.toHaveProperty("interview");
  });
});

describe("removing the relatives who were not asked about", () => {
  it("removes them with their lines and notes, and keeps everyone else", () => {
    const base = seedBaseFamily().canvas;
    const note = (id: string, nodeId: string) => ({ id, nodeId, text: "note" }) as CanvasData["annotations"][number];
    const canvas = removeUnaskedRelatives({
      ...base,
      annotations: [note("a1", "father"), note("a2", "proband"), note("a3", "")],
    });
    expect(canvas.nodes.map((n) => n.id)).toEqual(["proband"]);
    expect(canvas.edges).toEqual([]);
    expect(canvas.annotations.map((a) => a.id)).toEqual(["a2", "a3"]);
  });

  it("does not leave half of a twin pair behind", () => {
    const base = seedBaseFamily().canvas;
    const twin = { ...base.nodes.find((n) => n.id === "father")!, id: "twin" };
    const parents = base.nodes.map((n) => ({ ...n, isPlaceholder: false }));
    const line = { type: "parent-child" as const, sourceId: "father", twinGroup: "t1", twinType: "m" as const };
    const canvas = removeUnaskedRelatives({
      ...base,
      nodes: [...parents, twin],
      edges: [
        { ...line, id: "l1", targetId: "proband" },
        { ...line, id: "l2", targetId: "twin" },
      ],
    });
    expect(canvas.edges.map((e) => e.id)).toEqual(["l1"]);
    expect(canvas.edges[0]?.twinGroup).toBeUndefined();
    expect(canvas.edges[0]?.twinType).toBeUndefined();
  });

  it("is not printed with the chart", () => {
    render(<UnaskedRelativesNote count={2} onResume={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByTestId("unasked-relatives-note").closest("[data-print-hidden]")).not.toBeNull();
  });

  it("offers both choices and says how many people it means", () => {
    const onResume = vi.fn();
    const onRemove = vi.fn();
    render(<UnaskedRelativesNote count={1} onResume={onResume} onRemove={onRemove} />);
    expect(screen.getByText("1 relative not asked about yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume interview" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onResume).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledOnce();
  });
});

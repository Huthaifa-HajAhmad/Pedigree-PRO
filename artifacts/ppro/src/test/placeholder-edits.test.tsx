import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { UnaskedRelativesNote } from "@/features/pedigree-editor/overlay/UnaskedRelativesNote";
import { clinicalStatusOf, clinicalStatusUpdate } from "@/features/pedigree-editor/panels/properties/clinical-status";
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

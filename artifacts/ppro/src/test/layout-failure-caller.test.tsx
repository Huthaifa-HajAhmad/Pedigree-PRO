import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { INITIAL_STATE } from "../features/pedigree-editor/context/types";
import { pedigreeEditorReducer } from "../features/pedigree-editor/context/reducer";
import { usePedigreeGraphOperations } from "../features/pedigree-editor/hooks/use-pedigree-graph-operations";

const PINNED_FAILURE = { ok: false, reason: "pinned_conflict", nodeIds: ["a", "b"] };
const layoutResult = vi.hoisted(() => ({ current: { ok: false, reason: "pinned_conflict", nodeIds: ["a", "b"] } as Record<string, unknown> }));

vi.mock("../lib/layout-engine", async (original) => ({
  ...await original<typeof import("../lib/layout-engine")>(),
  resolveAndRecenterChecked: () => layoutResult.current,
}));

afterEach(() => {
  layoutResult.current = PINNED_FAILURE;
});

it("records a document size failure as the reason for the last layout failure", () => {
  layoutResult.current = { ok: false, reason: "document_bounds_exceeded", nodeIds: ["a"] };
  const person = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", y: 120 };
  const canvas = { nodes: [{ ...person, id: "a", type: "male" as const, x: 100 }, { ...person, id: "b", type: "female" as const, x: 200 }], edges: [], annotations: [] };
  let state: import("../features/pedigree-editor/context/types").PedigreeEditorState = { ...INITIAL_STATE, canvas };
  const dispatch = (action: Parameters<typeof pedigreeEditorReducer>[1]) => { state = pedigreeEditorReducer(state, action); };
  const { result } = renderHook(() => usePedigreeGraphOperations({ current: {} as never }, dispatch));
  act(() => result.current.createCoupleAndChild("a", "b"));
  expect(state.layoutFailureCount).toBe(1);
  expect(state.layoutFailureReason).toBe("document_bounds_exceeded");
});

it("does not add a child or alter undo history when layout fails", () => {
  const person = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", y: 120 };
  const canvas = { nodes: [{ ...person, id: "a", type: "male" as const, x: 100 }, { ...person, id: "b", type: "female" as const, x: 200 }], edges: [], annotations: [] };
  const previous = { nodes: [], edges: [], annotations: [] };
  let state: import("../features/pedigree-editor/context/types").PedigreeEditorState = { ...INITIAL_STATE, canvas, history: [previous], future: [previous] };
  const dispatch = (action: Parameters<typeof pedigreeEditorReducer>[1]) => { state = pedigreeEditorReducer(state, action); };
  const { result } = renderHook(() => usePedigreeGraphOperations({ current: {} as never }, dispatch));
  act(() => result.current.createCoupleAndChild("a", "b"));
  expect(state.canvas).toBe(canvas);
  expect(state.history).toEqual([previous]);
  expect(state.future).toEqual([previous]);
});

it("keeps the selection when adding a partner fails", async () => {
  const { usePedigreeMutations } = await import("../features/pedigree-editor/hooks/use-pedigree-mutations");
  const person = { id: "a", type: "male" as const, x: 100, y: 120, affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
  const canvas = { nodes: [person], edges: [], annotations: [] };
  let state: import("../features/pedigree-editor/context/types").PedigreeEditorState = { ...INITIAL_STATE, canvas, selectedIds: new Set(["a"]) };
  const stateRef = { get current() { return state; }, set current(value) { state = value; } };
  const dispatch = (action: Parameters<typeof pedigreeEditorReducer>[1]) => { state = pedigreeEditorReducer(state, action); };
  const { result } = renderHook(() => usePedigreeMutations(stateRef, { current: {} as never }, { current: canvas }, { current: null }, { current: 0 }, dispatch));
  act(() => result.current.addContextNode("partner"));
  expect(state.canvas).toBe(canvas);
  expect([...state.selectedIds]).toEqual(["a"]);
  expect(state.history).toEqual([]);
});

it("does not notify while React applies a rejected layout update", async () => {
  const person = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", y: 120 };
  const canvas = { nodes: [{ ...person, id: "a", type: "male" as const, x: 100 }, { ...person, id: "b", type: "female" as const, x: 200 }], edges: [], annotations: [] };
  let action: Parameters<typeof pedigreeEditorReducer>[1] | undefined;
  const { result } = renderHook(() => usePedigreeGraphOperations({ current: {} as never }, next => { action = next; }));
  act(() => result.current.createCoupleAndChild("a", "b"));
  const notify = vi.spyOn(await import("@/hooks/use-toast"), "toast");
  pedigreeEditorReducer({ ...INITIAL_STATE, canvas }, action!);
  expect(notify).not.toHaveBeenCalled();
  notify.mockRestore();
});

it("shows one notice per failed action under Strict Mode", async () => {
  const React = await import("react");
  const { useLayoutFailureNotice } = await import("../features/pedigree-editor/hooks/use-layout-failure-notice");
  const notify = vi.spyOn(await import("@/hooks/use-toast"), "toast");
  const person = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", y: 120 };
  const canvas = { nodes: [{ ...person, id: "a", type: "male" as const, x: 100 }, { ...person, id: "b", type: "female" as const, x: 200 }], edges: [], annotations: [] };
  const { result } = renderHook(() => {
    const [state, dispatch] = React.useReducer(pedigreeEditorReducer, { ...INITIAL_STATE, canvas });
    useLayoutFailureNotice(state.layoutFailureCount, state.layoutFailureReason, []);
    return { state, graph: usePedigreeGraphOperations({ current: {} as never }, dispatch) };
  }, { wrapper: React.StrictMode });
  act(() => {
    result.current.graph.createCoupleAndChild("a", "b");
    result.current.graph.createCoupleAndChild("a", "b");
  });
  expect(result.current.state.canvas).toBe(canvas);
  expect(result.current.state.history).toEqual([]);
  expect(notify).toHaveBeenCalledTimes(2);
  act(() => result.current.graph.createCoupleAndChild("a", "b"));
  expect(result.current.state.canvas).toBe(canvas);
  expect(result.current.state.future).toEqual([]);
  expect(notify).toHaveBeenCalledTimes(3);
  notify.mockRestore();
});

it("tells the user about the document size when a bounds failure is reported", async () => {
  const { useLayoutFailureNotice } = await import("../features/pedigree-editor/hooks/use-layout-failure-notice");
  const notify = vi.spyOn(await import("@/hooks/use-toast"), "toast");
  const { rerender } = renderHook(({ count, reason }) => useLayoutFailureNotice(count, reason, ["Ann"]), {
    initialProps: { count: 0, reason: null as null | "pinned_conflict" | "document_bounds_exceeded" },
  });
  rerender({ count: 1, reason: "document_bounds_exceeded" });
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({
    description: "Outside the document size: Ann. Enlarge the document size, or move them inside it, then try again.",
  }));
  notify.mockRestore();
});

it("keeps the pinned-people wording for a pinned failure", async () => {
  const { useLayoutFailureNotice } = await import("../features/pedigree-editor/hooks/use-layout-failure-notice");
  const notify = vi.spyOn(await import("@/hooks/use-toast"), "toast");
  const { rerender } = renderHook(({ count, reason }) => useLayoutFailureNotice(count, reason, ["Ann"]), {
    initialProps: { count: 0, reason: null as null | "pinned_conflict" | "document_bounds_exceeded" },
  });
  rerender({ count: 1, reason: "pinned_conflict" });
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({ description: "Pinned people are in the way: Ann. Move or unpin them, then try again." }));
  notify.mockRestore();
});

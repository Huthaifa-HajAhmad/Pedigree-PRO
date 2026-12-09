import { expect, it } from "vitest";
import { INITIAL_STATE } from "../features/pedigree-editor/context/types";
import { pedigreeEditorReducer } from "../features/pedigree-editor/context/reducer";

it("stores why the last layout failed and keeps the canvas", () => {
  const canvas = { nodes: [], edges: [], annotations: [] };
  const state = { ...INITIAL_STATE, canvas };
  const result = pedigreeEditorReducer(state, { type: "UPDATE_CANVAS", updater: () => ({ ok: false, reason: "document_bounds_exceeded", nodeIds: ["a"] }) });
  expect(result.layoutFailureCount).toBe(1);
  expect(result.layoutFailureReason).toBe("document_bounds_exceeded");
  expect(result.canvas).toBe(canvas);
});

it("stores the people named by the last failed layout", () => {
  const canvas = { nodes: [], edges: [], annotations: [] };
  const state = { ...INITIAL_STATE, canvas };
  const result = pedigreeEditorReducer(state, { type: "UPDATE_CANVAS", updater: () => ({ ok: false, reason: "pinned_conflict", nodeIds: ["a", "b"] }) });
  expect(result.layoutFailureNodeIds).toEqual(["a", "b"]);
});

it("keeps the canvas and undo history unchanged when an update is cancelled", () => {
  const canvas = { nodes: [], edges: [], annotations: [] };
  const prior = { nodes: [], edges: [], annotations: [] };
  const state = { ...INITIAL_STATE, canvas, history: [prior], future: [prior] };
  const result = pedigreeEditorReducer(state, { type: "UPDATE_CANVAS", updater: previous => previous });
  expect(result).toBe(state);
  expect(result.canvas).toBe(canvas);
  expect(result.history).toBe(state.history);
  expect(result.future).toBe(state.future);
});

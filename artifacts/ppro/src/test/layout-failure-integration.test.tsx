import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { INITIAL_STATE, type PedigreeEditorState } from "../features/pedigree-editor/context/types";
import { pedigreeEditorReducer } from "../features/pedigree-editor/context/reducer";
import { usePedigreeGraphOperations } from "../features/pedigree-editor/hooks/use-pedigree-graph-operations";

it("keeps a family unchanged when pinned people cannot be separated", () => {
  const base = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", y: 120, pinned: true };
  const canvas = { nodes: [{ ...base, id: "a", type: "male" as const, x: 120 }, { ...base, id: "b", type: "female" as const, x: 140 }], edges: [], annotations: [] };
  let state: PedigreeEditorState = { ...INITIAL_STATE, canvas };
  const dispatch = (action: Parameters<typeof pedigreeEditorReducer>[1]) => { state = pedigreeEditorReducer(state, action); };
  const { result } = renderHook(() => usePedigreeGraphOperations({ current: {} as never }, dispatch));
  act(() => result.current.createCoupleAndChild("a", "b"));
  expect(state.canvas).toBe(canvas);
  expect(state.history).toHaveLength(0);
});

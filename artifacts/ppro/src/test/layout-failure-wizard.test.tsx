import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PedigreeWizardDialog } from "../features/pedigree-editor/toolbar/groups/PedigreeWizardDialog";
import type { CanvasData } from "../features/pedigree-editor/canvas/types";
import { INITIAL_STATE, type PedigreeEditorState } from "../features/pedigree-editor/context/types";
import { pedigreeEditorReducer } from "../features/pedigree-editor/context/reducer";
import type { LayoutConflict } from "../lib/layout-bounds";

vi.mock("../lib/auto-layout", async (original) => ({
  ...await original<typeof import("../lib/auto-layout")>(),
  computeAutoLayoutChecked: () => ({ ok: false, reason: "pinned_conflict", nodeIds: ["p"] }),
}));

it("does not replace the canvas when the wizard layout fails", () => {
  const canvas = { nodes: [], edges: [], annotations: [] };
  const previous = { nodes: [], edges: [], annotations: [] };
  let state: PedigreeEditorState = { ...INITIAL_STATE, canvas, history: [previous], future: [previous] };
  const updateCanvas = (updater: (prev: CanvasData) => CanvasData | LayoutConflict) => { state = pedigreeEditorReducer(state, { type: "UPDATE_CANVAS", updater }); };
  render(<PedigreeWizardDialog open onClose={() => {}} updateCanvas={updateCanvas} canvasNodes={[]} openConfirm={() => {}} runAutoLayout={() => {}} />);
  for (let step = 0; step < 4; step++) fireEvent.click(screen.getByRole("button", { name: /next/i }));
  fireEvent.click(screen.getByRole("button", { name: /build pedigree/i }));
  expect(state.canvas).toBe(canvas);
  expect(state.canvas.edges).toBe(canvas.edges);
  expect(state.history).toEqual([previous]);
  expect(state.future).toEqual([previous]);
});

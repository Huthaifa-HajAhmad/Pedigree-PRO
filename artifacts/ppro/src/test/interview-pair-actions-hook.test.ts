import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { familyB } from "./fixtures/family-b";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeEditorOps } from "@/features/pedigree-editor/context/types";
import { useInterviewPairActions } from "@/features/pedigree-editor/interview-studio/useInterviewPairActions";

const toast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

function setup(canvas: CanvasData) {
  const updateCanvas = vi.fn();
  const interviewAddChild = vi.fn();
  const ops = { updateCanvas, interviewAddChild } as unknown as PedigreeEditorOps;
  const dispatch = vi.fn();
  const showStudioNotice = vi.fn();
  const { result } = renderHook(() =>
    useInterviewPairActions({ canvas, selectedIds: new Set(["III4", "III5"]), ops, dispatch, showStudioNotice }),
  );
  return { result, updateCanvas, interviewAddChild, dispatch, showStudioNotice };
}

describe("Studio pair actions: undo history stays honest", () => {
  it("links with exactly one canvas update and a notice derived from the real result", () => {
    toast.mockReset();
    const { result, updateCanvas, showStudioNotice } = setup(familyB());
    expect(result.current.selectedPair?.map((n) => n.id)).toEqual(["III4", "III5"]);
    act(() => result.current.handleLinkPair("III4", "III5"));
    expect(updateCanvas).toHaveBeenCalledTimes(1);
    expect(showStudioNotice).toHaveBeenCalledWith("Linked as consanguineous couple · child F = 1/16");
    expect(toast).not.toHaveBeenCalled();
  });

  it("a refused link pushes no history step, claims no success and explains why", () => {
    toast.mockReset();
    const { result, updateCanvas, showStudioNotice } = setup(familyB());
    act(() => result.current.handleLinkPair("III1", "III2"));
    expect(updateCanvas).not.toHaveBeenCalled();
    expect(showStudioNotice).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
  });

  it("does not record a no-op status change", () => {
    const { result, updateCanvas, showStudioNotice } = setup(familyB());
    act(() => result.current.handleSetUnionStatus("II5", "II6", "couple"));
    expect(updateCanvas).not.toHaveBeenCalled();
    expect(showStudioNotice).not.toHaveBeenCalled();
    act(() => result.current.handleSetUnionStatus("II5", "II6", "separated"));
    expect(updateCanvas).toHaveBeenCalledTimes(1);
    expect(showStudioNotice).toHaveBeenCalledWith("Marked as separated");
  });

  it("adds a child to that specific couple", () => {
    const { result, interviewAddChild, showStudioNotice } = setup(familyB());
    act(() => result.current.handleAddPairChild("II5", "male", "II6"));
    expect(interviewAddChild).toHaveBeenCalledWith("II5", "male", "II6");
    expect(showStudioNotice).toHaveBeenCalledWith("Added their son");
  });
});

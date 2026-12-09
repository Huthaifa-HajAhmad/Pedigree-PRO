import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useOpenedOnce } from "@/features/pedigree-editor/toolbar/groups/use-opened-once";

describe("useOpenedOnce", () => {
  it("is false before the dialog has ever been opened", () => {
    const { result } = renderHook(({ open }) => useOpenedOnce(open), { initialProps: { open: false } });
    expect(result.current).toBe(false);
  });

  it("is true as soon as the dialog opens", () => {
    const { result, rerender } = renderHook(({ open }) => useOpenedOnce(open), { initialProps: { open: false } });
    rerender({ open: true });
    expect(result.current).toBe(true);
  });

  it("stays true after the dialog closes, so its close animation can run", () => {
    const { result, rerender } = renderHook(({ open }) => useOpenedOnce(open), { initialProps: { open: true } });
    rerender({ open: false });
    expect(result.current).toBe(true);
  });
});

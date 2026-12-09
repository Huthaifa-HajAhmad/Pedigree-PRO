import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const toast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({ toast: (...args: unknown[]) => toast(...args) }));

import { useCopyFeedback } from "@/hooks/use-copy-feedback";

function clipboardThat(writeText: (text: string) => Promise<void>): void {
  vi.stubGlobal("navigator", { clipboard: { writeText } });
}

describe("useCopyFeedback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    toast.mockReset();
  });

  it("shows the copied state for two seconds after a copy works", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    clipboardThat(writeText);
    const { result } = renderHook(() => useCopyFeedback());

    await act(() => result.current.copy("abc"));

    expect(writeText).toHaveBeenCalledWith("abc");
    expect(result.current.copied).toBe(true);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.copied).toBe(false);
    expect(toast).not.toHaveBeenCalled();
  });

  it("tells the person when the clipboard refuses the copy", async () => {
    clipboardThat(async () => { throw new DOMException("denied", "NotAllowedError"); });
    const { result } = renderHook(() => useCopyFeedback());

    await act(() => result.current.copy("abc"));

    expect(result.current.copied).toBe(false);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't copy", variant: "destructive" }));
  });

  it("tells the person when there is no clipboard at all", async () => {
    vi.stubGlobal("navigator", {});
    const { result } = renderHook(() => useCopyFeedback());

    await act(() => result.current.copy("abc"));

    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't copy" }));
  });
});

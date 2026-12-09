import { renderHook, act, waitFor } from "@testing-library/react";
import type { Pedigree } from "@workspace/api-client-react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const { encryptDraftMock, decryptDraftMock } = vi.hoisted(() => ({
  encryptDraftMock: vi.fn(async (plain: string) => plain),
  decryptDraftMock: vi.fn(async (stored: string) => stored),
}));

vi.mock("@workspace/browser-backend", () => ({
  encryptDraft: encryptDraftMock,
  decryptDraft: decryptDraftMock,
}));

import { usePedigreeDraft } from "@/hooks/use-pedigree-draft";

const DRAFT_KEY = "ppro_draft_1";
const SERVER_SAVE = "2026-01-01T10:00:00.000Z";
const LATER_EDIT_MS = Date.parse("2026-01-01T11:00:00.000Z");
const EARLIER_EDIT_MS = Date.parse("2026-01-01T09:00:00.000Z");

function makeNode(id: string): PedigreeNode {
  return { id, type: "male", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0 };
}

function makeCanvas(...ids: string[]): CanvasData {
  return { nodes: ids.map(makeNode), edges: [], annotations: [] } as CanvasData;
}

function makePedigree(updatedAt: string): Pedigree {
  return { id: 1, title: "Test", updated_at: updatedAt } as Pedigree;
}

function renderDraftHook(pedigree: Pedigree, canvas: CanvasData | null = null) {
  const canvasRef = { current: canvas };
  const draftKeyRef = { current: "" };
  const hook = renderHook(() => usePedigreeDraft({ id: 1, pedigreeData: pedigree, canvasRef, draftKeyRef }));
  return { ...hook, canvasRef };
}

describe("usePedigreeDraft — crash recovery banner", () => {
  beforeEach(() => {
    localStorage.clear();
    encryptDraftMock.mockClear();
    decryptDraftMock.mockClear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("shows the restore banner when the draft is newer than the last saved pedigree", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), at: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));
  });

  it("does not show the banner when the draft is older than the last saved pedigree", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), at: EARLIER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(result.current.showDraftBanner).toBe(false);
  });

  it("offers the draft when the saved pedigree has an unreadable timestamp, so unsaved work is not silently overwritten", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), at: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree("not-a-date"));

    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));
  });
});

describe("usePedigreeDraft — auto-save skips unchanged canvases", () => {
  beforeEach(() => {
    localStorage.clear();
    encryptDraftMock.mockClear();
    decryptDraftMock.mockClear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("encrypts and writes only when the canvas content changes, and stamps the write time", async () => {
    const { canvasRef } = renderDraftHook(makePedigree(SERVER_SAVE), makeCanvas("n1"));

    // First tick: the canvas has never been saved in this session, so it is written once.
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(encryptDraftMock).toHaveBeenCalledTimes(1);

    // Three more ticks with no edits: nothing should be re-encrypted or rewritten.
    await act(async () => { await vi.advanceTimersByTimeAsync(4500); });
    expect(encryptDraftMock).toHaveBeenCalledTimes(1);

    // A real edit is saved on the next tick, with the write time recorded.
    canvasRef.current = makeCanvas("n1", "n2");
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(encryptDraftMock).toHaveBeenCalledTimes(2);

    const savedPayload = JSON.parse(encryptDraftMock.mock.calls[1]![0]) as { canvas: CanvasData; at: number };
    expect(savedPayload.canvas.nodes.map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(typeof savedPayload.at).toBe("number");
  });
});

describe("usePedigreeDraft — legacy draft formats", () => {
  beforeEach(() => { localStorage.clear(); encryptDraftMock.mockClear(); decryptDraftMock.mockClear(); });
  afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it("migrates a legacy plaintext draft: offers it, then saves it encrypted", async () => {
    decryptDraftMock.mockRejectedValueOnce(new Error("not encrypted"));
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), at: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));
    await waitFor(() => expect(encryptDraftMock).toHaveBeenCalledTimes(1));
    const migrated = JSON.parse(encryptDraftMock.mock.calls[0]![0]) as { canvas: CanvasData; at: number };
    expect(migrated.at).toBe(LATER_EDIT_MS);
    expect(migrated.canvas.nodes.map((n) => n.id)).toEqual(["n1"]);
    expect(localStorage.getItem(DRAFT_KEY)).toBe(encryptDraftMock.mock.calls[0]![0]);
  });

  it("reads a legacy draft that keeps its people at the top level, and restores them", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ nodes: makeCanvas("n1").nodes, at: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));
    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));

    const setCanvas = vi.fn();
    const setHistory = vi.fn();
    const setFuture = vi.fn();
    act(() => result.current.handleRestoreDraft(setCanvas, setHistory, setFuture));

    const restored = setCanvas.mock.calls[0]![0] as CanvasData;
    expect(restored.nodes.map((n) => n.id)).toEqual(["n1"]);
    expect(setHistory).toHaveBeenCalledWith([]);
    expect(setFuture).toHaveBeenCalledWith([]);
    expect(result.current.showDraftBanner).toBe(false);
  });

});

describe("usePedigreeDraft — draft contents", () => {
  beforeEach(() => { localStorage.clear(); encryptDraftMock.mockClear(); decryptDraftMock.mockClear(); });
  afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it("ignores an unreadable draft, logs a warning, and still turns auto-save on", async () => {
    decryptDraftMock.mockRejectedValueOnce(new Error("bad key"));
    localStorage.setItem(DRAFT_KEY, "not json");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current.showDraftBanner).toBe(false);
    expect(result.current.draftEnabledRef.current).toBe(true);
  });

  it("does not offer a draft that holds no people", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas(), at: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await waitFor(() => expect(result.current.draftEnabledRef.current).toBe(true));
    expect(result.current.showDraftBanner).toBe(false);
  });

  it("reads the timestamp field when the draft has no at field", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), timestamp: LATER_EDIT_MS }));

    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));

    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));
  });

});

describe("usePedigreeDraft — banner actions and page close", () => {
  beforeEach(() => { localStorage.clear(); encryptDraftMock.mockClear(); decryptDraftMock.mockClear(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); });

  it("dismissing the banner deletes the stored draft", async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ canvas: makeCanvas("n1"), at: LATER_EDIT_MS }));
    const { result } = renderDraftHook(makePedigree(SERVER_SAVE));
    await waitFor(() => expect(result.current.showDraftBanner).toBe(true));

    act(() => result.current.handleDismissDraft());

    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(result.current.showDraftBanner).toBe(false);
  });

  it("saves the latest encrypted canvas again when the page is closing", async () => {
    vi.useFakeTimers();
    renderDraftHook(makePedigree(SERVER_SAVE), makeCanvas("n1"));
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    localStorage.removeItem(DRAFT_KEY);

    act(() => { window.dispatchEvent(new Event("beforeunload")); });

    expect(localStorage.getItem(DRAFT_KEY)).toBe(encryptDraftMock.mock.calls[0]![0]);
  });
});

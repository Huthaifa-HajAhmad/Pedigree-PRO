import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFirstRunGate, type ProfilesQueryLike } from "@/hooks/use-first-run-gate";
import { detectRuntime } from "@/lib/runtime";

const apiCall = vi.fn();
vi.mock("../../../../lib/api-client-react/src/adapter", () => ({
  apiCall: (...args: unknown[]) => apiCall(...args),
  detectApiMode: () => "browser",
  isTauriRuntime: () => "__TAURI_INTERNALS__" in window || "__TAURI__" in window,
  getBackendInitError: () => null,
}));

function query(overrides: Partial<ProfilesQueryLike> = {}): ProfilesQueryLike {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("First-run gate", () => {
  it("shows setup when there is no profile and the workspace when there is one", () => {
    expect(renderHook(() => useFirstRunGate(query({ data: [] }))).result.current.view).toBe("setup");
    expect(renderHook(() => useFirstRunGate(query({ data: [{ id: "p1" }] }))).result.current.view).toBe("app");
    expect(renderHook(() => useFirstRunGate(query({ isLoading: true }))).result.current.view).toBe("loading");
  });

  it("keeps setup on screen after creation even when the refreshed profile list arrives", () => {
    let q = query({ data: [] });
    const { result, rerender } = renderHook(() => useFirstRunGate(q));
    act(() => result.current.onCreated());

    q = query({ data: [{ id: "p1" }] });
    rerender();
    expect(result.current.view).toBe("setup");

    act(() => result.current.onComplete());
    expect(result.current.view).toBe("app");
  });

  it("waits for the refreshed list instead of reopening setup when Open workspace is pressed early", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    let q = query({ data: [], refetch });
    const { result, rerender } = renderHook(() => useFirstRunGate(q));
    act(() => result.current.onCreated());
    act(() => result.current.onComplete());

    expect(refetch).toHaveBeenCalled();
    expect(result.current.view).toBe("loading");

    q = query({ data: [{ id: "p1" }], refetch });
    rerender();
    expect(result.current.view).toBe("app");
  });

  it("shows a retryable error instead of first-run setup when the profile list cannot be read", () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    let q = query({ isError: true, refetch });
    const { result, rerender } = renderHook(() => useFirstRunGate(q));
    expect(result.current.view).toBe("error");

    act(() => result.current.retry());
    expect(refetch).toHaveBeenCalledTimes(1);

    q = query({ data: [{ id: "existing" }], refetch });
    rerender();
    expect(result.current.view).toBe("app");
  });

  it("returns to setup if every profile is later deleted", () => {
    let q = query({ data: [] });
    const { result, rerender } = renderHook(() => useFirstRunGate(q));
    act(() => result.current.onCreated());
    act(() => result.current.onComplete());
    q = query({ data: [{ id: "p1" }] });
    rerender();
    q = query({ data: [] });
    rerender();
    expect(result.current.view).toBe("setup");
  });
});

describe("Runtime detection", () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("reports browser by default and desktop inside Tauri", () => {
    expect(detectRuntime()).toBe("browser");
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(detectRuntime()).toBe("desktop");
  });
});

describe("Browser profile creation", () => {
  afterEach(() => apiCall.mockReset());

  it("removes the half-created profile when its private key cannot be stored", async () => {
    const { createProfile } = await import("../../../../lib/api-client-react/src/backend-client");
    apiCall.mockImplementation(async (cmd: string) => {
      if (cmd === "create_profile") return { id: "p-new", public_key: "pk" };
      if (cmd === "store_profile_key") throw new Error("QuotaExceededError");
      return undefined;
    });

    await expect(createProfile({ display_name: "Dr. A", role_label: "Pediatrician" })).rejects.toThrow(
      "QuotaExceededError",
    );
    expect(apiCall).toHaveBeenCalledWith("delete_profile", { profile_id: "p-new" });
  });
});

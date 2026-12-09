import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { CanvasConfigProvider, useCanvasConfig } from "../features/pedigree-editor/context/CanvasConfigContext";

beforeEach(() => {
  localStorage.clear();
});

it("keeps the saved document limit as given when the generation grid changes", () => {
  const { result } = renderHook(() => useCanvasConfig(), { wrapper: CanvasConfigProvider });
  act(() => result.current.updateConfig({ documentBounds: { maxX: 900, maxY: 900 } }));
  act(() => result.current.updateConfig({ genGrid: 100 }));
  expect(result.current.config.documentBounds).toEqual({ maxX: 900, maxY: 900 });
});

it("drops the old left edge from a document limit saved by an earlier version", () => {
  localStorage.setItem("ppro_canvas_config", JSON.stringify({ documentBounds: { minX: 120, maxX: 900, maxY: 900 } }));
  const { result } = renderHook(() => useCanvasConfig(), { wrapper: CanvasConfigProvider });
  expect(result.current.config.documentBounds).toEqual({ maxX: 900, maxY: 900 });
});

it("keeps having no document limit when the generation grid changes", () => {
  const { result } = renderHook(() => useCanvasConfig(), { wrapper: CanvasConfigProvider });
  act(() => result.current.updateConfig({ genGrid: 100 }));
  expect(result.current.config.documentBounds).toBeUndefined();
});

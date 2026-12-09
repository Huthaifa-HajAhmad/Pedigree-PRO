import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DocumentSizeSection } from "../features/pedigree-editor/panels/settings/DocumentSizeSection";

const GEN_GRID = 120;

function renderSection(value: { maxX: number; maxY: number } | undefined, onChange = vi.fn()) {
  render(<DocumentSizeSection value={value} genGrid={GEN_GRID} onChange={onChange} />);
  return { onChange, width: screen.getByLabelText(/width/i), height: screen.getByLabelText(/height/i) };
}

it("shows the saved size", () => {
  const { width, height } = renderSection({ maxX: 1200, maxY: 800 });
  expect((width as HTMLInputElement).value).toBe("1200");
  expect((height as HTMLInputElement).value).toBe("800");
});

it("shows empty fields when there is no limit", () => {
  const { width, height } = renderSection(undefined);
  expect((width as HTMLInputElement).value).toBe("");
  expect((height as HTMLInputElement).value).toBe("");
});

it("saves the document size", () => {
  const { onChange, width, height } = renderSection(undefined);
  fireEvent.change(width, { target: { value: "1200" } });
  fireEvent.change(height, { target: { value: "800" } });
  expect(onChange).toHaveBeenLastCalledWith({ maxX: 1200, maxY: 800 });
});

it("removes the limit when both fields are cleared", () => {
  const { onChange, width, height } = renderSection({ maxX: 1200, maxY: 800 });
  fireEvent.change(width, { target: { value: "" } });
  fireEvent.change(height, { target: { value: "" } });
  expect(onChange).toHaveBeenLastCalledWith(undefined);
});

it("treats a single empty field as no limit on that side", () => {
  const { onChange, width } = renderSection(undefined);
  fireEvent.change(width, { target: { value: "1000" } });
  expect(onChange).toHaveBeenLastCalledWith({ maxX: 1000, maxY: Number.MAX_SAFE_INTEGER });
});

it("rejects text and sizes at or below the left margin, and saves nothing", () => {
  const { onChange, width } = renderSection(undefined);
  fireEvent.change(width, { target: { value: "abc" } });
  expect(width.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText(/greater than 120/i)).toBeTruthy();
  fireEvent.change(width, { target: { value: "120" } });
  expect(width.getAttribute("aria-invalid")).toBe("true");
  expect(onChange).not.toHaveBeenCalled();
});

it("clears the error once the field holds a valid size", () => {
  const { width } = renderSection(undefined);
  fireEvent.change(width, { target: { value: "5" } });
  fireEvent.change(width, { target: { value: "500" } });
  expect(width.getAttribute("aria-invalid")).toBe("false");
  expect(screen.queryByText(/greater than 120/i)).toBeNull();
});


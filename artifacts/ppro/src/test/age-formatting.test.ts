import { render } from "@testing-library/react";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { formatAgeLabel } from "@/lib/ageFormatting";
import { exportPPTX } from "@/lib/exporters/pptxExporter";
import type { ExportNode } from "@/lib/exporters/types";

type Run = { text: string; options?: { italic?: boolean; bold?: boolean; breakLine?: boolean } };
const { texts } = vi.hoisted(() => ({ texts: [] as (string | Run[])[] }));

vi.mock("pptxgenjs", () => ({
  default: class {
    ShapeType = { rect: "rect", ellipse: "ellipse", diamond: "diamond", line: "line" };
    addSlide() {
      return {
        background: {},
        addShape() {},
        addText(text: string | Run[]) {
          texts.push(text);
        },
      };
    }
    async write() {
      return new Blob();
    }
  },
}));

vi.mock("@/lib/exporters/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
  triggerDownload: vi.fn(),
}));

beforeEach(() => {
  texts.length = 0;
});

describe("formatAgeLabel", () => {
  it("appends y only to bare numbers and preserves qualified/text ages", () => {
    expect(formatAgeLabel("45")).toBe("45y");
    expect(formatAgeLabel("1.5")).toBe("1.5y");
    expect(formatAgeLabel(" 45 ")).toBe("45y");
    expect(formatAgeLabel("~45")).toBe("~45");
    expect(formatAgeLabel("d. 64")).toBe("d. 64");
    expect(formatAgeLabel("40s")).toBe("40s");
    expect(formatAgeLabel("6m")).toBe("6m");
    expect(formatAgeLabel("")).toBe("");
    expect(formatAgeLabel(undefined)).toBe("");
  });

  it("renders qualified ages without appending y in NodeShape and exportPPTX", async () => {
    const noop = vi.fn();
    const baseNode: PedigreeNode = {
      id: "n1",
      type: "male",
      affected: false,
      carrier: false,
      deceased: true,
      proband: false,
      label: "Grandfather",
      age: "d. 64",
      x: 0,
      y: 0,
    };

    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(NodeShape, {
          node: baseNode,
          selected: false,
          isLinkSource: false,
          invalid: false,
          onClick: noop,
          onDragStart: noop,
          onContextMenu: noop,
          onDoubleClick: noop,
        }),
      ),
    );
    const svgTexts = Array.from(container.querySelectorAll("text")).map((el) => el.textContent);
    expect(svgTexts).toContain("d. 64");
    expect(svgTexts).not.toContain("d. 64y");

    const exportNode: ExportNode = { ...baseNode, age: "40s" };
    await exportPPTX({ title: "Age test" }, { nodes: [exportNode], edges: [] });
    const runs = texts.find((t): t is Run[] => Array.isArray(t));
    expect(runs?.some((r) => r.text === "40s")).toBe(true);
    expect(runs?.some((r) => r.text === "40sy")).toBe(false);
  });
});

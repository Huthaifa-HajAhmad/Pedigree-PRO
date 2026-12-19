import { render } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import { computeLabelBelowHeight } from "@/features/pedigree-editor/canvas/canvasUtils";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { LegendPanel } from "@/features/pedigree-editor/overlay/LegendPanel";
import { computeExportViewBox } from "@/lib/exporters/svgCapture";

const baseNode: PedigreeNode = {
  id: "n1",
  type: "female",
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
  label: "Aunt",
  age: "42",
  x: 0,
  y: 0,
};

const noop = vi.fn();

describe("Unknown affected status and multi-line feature rendering", () => {
  it("renders ? under the symbol when interview.statusUnknown is true and not affected", () => {
    const { container } = render(
      <svg>
        <NodeShape
          node={{ ...baseNode, interview: { statusUnknown: true } }}
          selected={false}
          isLinkSource={false}
          invalid={false}
          onClick={noop}
          onDragStart={noop}
          onContextMenu={noop}
          onDoubleClick={noop}
        />
      </svg>,
    );

    const texts = Array.from(container.querySelectorAll("text")).map((el) => el.textContent);
    expect(texts).toContain("?");
  });

  it("does not render ? when node is affected even if statusUnknown was previously set", () => {
    const { container } = render(
      <svg>
        <NodeShape
          node={{ ...baseNode, affected: true, interview: { statusUnknown: true } }}
          selected={false}
          isLinkSource={false}
          invalid={false}
          onClick={noop}
          onDragStart={noop}
          onContextMenu={noop}
          onDoubleClick={noop}
        />
      </svg>,
    );

    const texts = Array.from(container.querySelectorAll("text")).map((el) => el.textContent);
    expect(texts).not.toContain("?");
  });

  it("renders up to 3 feature lines plus +N more and falls back to condition", () => {
    const { container: multiContainer } = render(
      <svg>
        <NodeShape
          node={{
            ...baseNode,
            features: [
              { id: "f1", text: "Ataxia" },
              { id: "f2", text: "Hearing loss" },
              { id: "f3", text: "Retinopathy" },
              { id: "f4", text: "Cardiomyopathy" },
              { id: "f5", text: "Diabetes" },
            ],
          }}
          selected={false}
          isLinkSource={false}
          invalid={false}
          onClick={noop}
          onDragStart={noop}
          onContextMenu={noop}
          onDoubleClick={noop}
        />
      </svg>,
    );

    const multiTexts = Array.from(multiContainer.querySelectorAll("text")).map((el) => el.textContent);
    expect(multiTexts).toContain("Ataxia");
    expect(multiTexts).toContain("Hearing loss");
    expect(multiTexts).toContain("Retinopathy");
    expect(multiTexts).not.toContain("Cardiomyopathy");
    expect(multiTexts).toContain("+2 more");

    const { container: legacyContainer } = render(
      <svg>
        <NodeShape
          node={{ ...baseNode, condition: "Marfan syndrome" }}
          selected={false}
          isLinkSource={false}
          invalid={false}
          onClick={noop}
          onDragStart={noop}
          onContextMenu={noop}
          onDoubleClick={noop}
        />
      </svg>,
    );
    const legacyTexts = Array.from(legacyContainer.querySelectorAll("text")).map((el) => el.textContent);
    expect(legacyTexts).toContain("Marfan syndrome");
  });

  it("expands computeLabelBelowHeight for statusUnknown and multi-line features", () => {
    const baseline = computeLabelBelowHeight(baseNode);
    const withUnknown = computeLabelBelowHeight({ ...baseNode, interview: { statusUnknown: true } });
    const withFeatures = computeLabelBelowHeight({
      ...baseNode,
      interview: { statusUnknown: true },
      features: [
        { id: "f1", text: "Ataxia" },
        { id: "f2", text: "Hearing loss" },
        { id: "f3", text: "Retinopathy" },
        { id: "f4", text: "Cardiomyopathy" },
      ],
    });

    expect(withUnknown).toBeGreaterThan(baseline);
    expect(withFeatures).toBeGreaterThan(withUnknown);
  });

  it("expands computeExportViewBox vertically for statusUnknown and multi-line features", () => {
    const topNode: PedigreeNode = { ...baseNode, id: "top", y: 0 };
    const bottomPlain: PedigreeNode = { ...baseNode, id: "bot", y: 360 };
    const bottomRich: PedigreeNode = {
      ...baseNode,
      id: "bot",
      y: 360,
      interview: { statusUnknown: true },
      features: [
        { id: "f1", text: "Ataxia" },
        { id: "f2", text: "Hearing loss" },
        { id: "f3", text: "Retinopathy" },
        { id: "f4", text: "Cardiomyopathy" },
      ],
    };

    const vbPlain = computeExportViewBox([topNode, bottomPlain]);
    const vbRich = computeExportViewBox([topNode, bottomRich]);
    expect(vbRich.h).toBeGreaterThan(vbPlain.h);
  });

  it("renders statusUnknown legend entry in LegendPanel", () => {
    const { getByText } = render(
      <LegendPanel
        expanded={true}
        entries={[
          { key: "female", label: "Female" },
          { key: "statusUnknown", label: "Unknown affected status" },
        ]}
      />,
    );
    expect(getByText("Unknown affected status")).toBeTruthy();
  });
});

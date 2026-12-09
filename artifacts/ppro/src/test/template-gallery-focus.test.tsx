import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClinicalGroup } from "@/features/pedigree-editor/toolbar/groups/ClinicalGroup";

const noop = () => {};

function GroupWithGalleryState() {
  const [showTemplates, setShowTemplates] = useState(false);
  return (
    <ClinicalGroup
      showTemplates={showTemplates}
      setShowTemplates={setShowTemplates}
      showRiskPanel={false}
      setShowRiskPanel={noop}
      showValidation={false}
      setShowValidation={noop}
      showLegend={false}
      setShowLegend={noop}
      validation={{ errors: [], warnings: [] } as never}
      templates={[]}
      buildTemplate={() => ({ nodes: [], edges: [] }) as never}
      updateCanvas={noop}
      canvasNodes={[]}
      canvasEdges={[]}
      openConfirm={noop as never}
      runAutoLayout={noop}
    />
  );
}

describe("template gallery focus", () => {
  afterEach(cleanup);

  it("returns keyboard focus to the Templates button when the gallery closes", async () => {
    render(<GroupWithGalleryState />);
    const button = screen.getByTestId("button-templates");
    button.focus();
    fireEvent.click(button);
    const dialog = await screen.findByRole("dialog");

    fireEvent.keyDown(dialog, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(button));
  });
});

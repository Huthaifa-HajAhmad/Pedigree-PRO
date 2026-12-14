import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { RelationshipModalPopover } from "@/features/pedigree-editor/panels/family-interview/RelationshipModalPopover";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { addInterviewParents, addInterviewPartner } from "@/features/pedigree-editor/utils/interview-mutations";
import { calculateInbreeding } from "@/lib/inbreeding";

function stripPaternalGrandparents(canvas: CanvasData): CanvasData {
  const drop = new Set(["pgm", "pgf"]);
  return {
    ...canvas,
    nodes: canvas.nodes.filter((n) => !drop.has(n.id)),
    edges: canvas.edges.filter((e) => !drop.has(e.sourceId) && !drop.has(e.targetId)),
  };
}

describe("RelationshipModalPopover follow-up order & blocking feedback", () => {
  it("asks older generation FIRST for uncle-niece, then evaluates side on the younger partner", () => {
    const { canvas: fullBase, probandId } = seedBaseFamily();
    const matOnly = stripPaternalGrandparents(fullBase);
    const withPartner = addInterviewPartner(matOnly, probandId);

    let latestCanvas = withPartner.canvas;
    function Harness() {
      const [canvas, setCanvas] = useState<CanvasData>(withPartner.canvas);
      latestCanvas = canvas;
      const proband = canvas.nodes.find((n) => n.id === probandId)!;
      const partner = canvas.nodes.find((n) => n.id === withPartner.createdId)!;
      return (
        <RelationshipModalPopover
          canvas={canvas}
          node={proband}
          partner={partner}
          onUpdateCanvas={(updater) => setCanvas(updater)}
        />
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByTestId(`button-how-related-${withPartner.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /Uncle–niece/i }));

    // Must ask "Who is the older generation?" FIRST (before "Through which side?")
    expect(screen.getByText(/Who is the older generation\?/i)).toBeInTheDocument();
    expect(screen.queryByText(/Through which side\?/i)).not.toBeInTheDocument();

    // Pick Proband as older -> Partner is younger (has 0 parents, so side MUST now be asked for Partner)
    fireEvent.click(screen.getByRole("button", { name: /Proband/i }));
    expect(screen.getByText(/Through which side\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Mother's side/i }));

    // Relationship applied: Partner is Proband's niece/nephew
    const couple = latestCanvas.edges.find(
      (e) =>
        e.type === "consanguinity" &&
        ((e.sourceId === probandId && e.targetId === withPartner.createdId) ||
          (e.targetId === probandId && e.sourceId === withPartner.createdId)),
    );
    expect(couple).toBeDefined();
    expect(calculateInbreeding(latestCanvas.nodes, latestCanvas.edges)).toEqual([]);
  });

  it("skips side prompt after older-gen selection when younger partner already has an unambiguous side", () => {
    const { canvas: fullBase, probandId } = seedBaseFamily();
    const matOnly = stripPaternalGrandparents(fullBase);
    const withPartner = addInterviewPartner(matOnly, probandId);

    let latestCanvas = withPartner.canvas;
    function Harness() {
      const [canvas, setCanvas] = useState<CanvasData>(withPartner.canvas);
      latestCanvas = canvas;
      const proband = canvas.nodes.find((n) => n.id === probandId)!;
      const partner = canvas.nodes.find((n) => n.id === withPartner.createdId)!;
      return (
        <RelationshipModalPopover
          canvas={canvas}
          node={proband}
          partner={partner}
          onUpdateCanvas={(updater) => setCanvas(updater)}
        />
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByTestId(`button-how-related-${withPartner.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /Uncle–niece/i }));

    // Pick Partner as older -> Proband is younger and only has maternal grandparents -> commits immediately
    fireEvent.click(screen.getByRole("button", { name: /Partner/i }));
    expect(screen.queryByText(/Through which side\?/i)).not.toBeInTheDocument();
    const couple = latestCanvas.edges.find(
      (e) =>
        e.type === "consanguinity" &&
        ((e.sourceId === probandId && e.targetId === withPartner.createdId) ||
          (e.targetId === probandId && e.sourceId === withPartner.createdId)),
    );
    expect(couple).toBeDefined();
  });

  it("displays a clear user-facing error and keeps popover open when relationship is blocked", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const p = addInterviewPartner(base, probandId);
    const pParents = addInterviewParents(p.canvas, p.createdId);
    const pMomId = pParents.createdIds.find((id) => pParents.canvas.nodes.find((n) => n.id === id)?.type === "female")!;
    const pDadId = pParents.createdIds.find((id) => id !== pMomId)!;
    const withMatGp = addInterviewParents(pParents.canvas, pMomId);
    const withBothGp = addInterviewParents(withMatGp.canvas, pDadId);
    const confirmedBothSides: CanvasData = {
      ...withBothGp.canvas,
      nodes: withBothGp.canvas.nodes.map((n) =>
        n.id === "mgf" || n.id === "mgm" || n.id === "mother" ? { ...n, isPlaceholder: false } : n,
      ),
    };

    function Harness() {
      const [canvas, setCanvas] = useState<CanvasData>(confirmedBothSides);
      const proband = canvas.nodes.find((n) => n.id === probandId)!;
      const partner = canvas.nodes.find((n) => n.id === p.createdId)!;
      return (
        <RelationshipModalPopover
          canvas={canvas}
          node={proband}
          partner={partner}
          onUpdateCanvas={(updater) => setCanvas(updater)}
        />
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByTestId(`button-how-related-${p.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /^First cousins$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Mother's side/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/confirmed/i);
  });
});

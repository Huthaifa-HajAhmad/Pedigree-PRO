import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { RelationshipModalPopover } from "@/features/pedigree-editor/panels/family-interview/RelationshipModalPopover";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import {
  addInterviewParents,
  addInterviewPartner,
  addInterviewSibling,
} from "@/features/pedigree-editor/utils/interview-mutations";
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

    // Must ask "Who is the older generation?" FIRST (before the side prompt)
    expect(screen.getByText(/Who is the older generation\?/i)).toBeInTheDocument();
    expect(screen.queryByText(/mother's or father's side\?/i)).not.toBeInTheDocument();

    // Pick Proband as older -> Partner is younger (unlabeled, so prompt names "the partner")
    fireEvent.click(screen.getByRole("button", { name: /Proband/i }));
    expect(screen.getByText(/Through the partner's mother's or father's side\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Mother's side/i }));

    // Relationship applied: Partner is Proband's niece/nephew via partner's maternal side
    const couple = latestCanvas.edges.find(
      (e) =>
        e.type === "consanguinity" &&
        ((e.sourceId === probandId && e.targetId === withPartner.createdId) ||
          (e.targetId === probandId && e.sourceId === withPartner.createdId)),
    );
    expect(couple).toBeDefined();
    const partnerParents = latestCanvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === withPartner.createdId)
      .map((e) => latestCanvas.nodes.find((n) => n.id === e.sourceId)!);
    const partnerMom = partnerParents.find((n) => n.type === "female")!;
    const partnerDad = partnerParents.find((n) => n.type === "male")!;
    expect(partnerMom).toBeDefined();
    expect(partnerDad).toBeDefined();
    const momParents = latestCanvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === partnerMom.id)
      .map((e) => e.sourceId)
      .sort();
    expect(momParents).toEqual(["father", "mother"]);
    expect(latestCanvas.edges.some((e) => e.type === "parent-child" && e.targetId === partnerDad.id)).toBe(false);
    expect(latestCanvas.edges.some((e) => e.sourceId === partnerMom.id && e.targetId === probandId)).toBe(false);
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
    expect(screen.queryByText(/mother's or father's side\?/i)).not.toBeInTheDocument();
    const couple = latestCanvas.edges.find(
      (e) =>
        e.type === "consanguinity" &&
        ((e.sourceId === probandId && e.targetId === withPartner.createdId) ||
          (e.targetId === probandId && e.sourceId === withPartner.createdId)),
    );
    expect(couple).toBeDefined();
    const partnerParents = latestCanvas.edges
      .filter((e) => e.type === "parent-child" && e.targetId === withPartner.createdId)
      .map((e) => e.sourceId)
      .sort();
    expect(partnerParents).toEqual(["mgf", "mgm"]);
    expect(
      latestCanvas.edges.some(
        (e) => e.type === "parent-child" && e.sourceId === withPartner.createdId && e.targetId === "mother",
      ),
    ).toBe(false);
    expect(
      latestCanvas.edges.some((e) => e.type === "parent-child" && e.sourceId === "mother" && e.targetId === probandId),
    ).toBe(true);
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

  it("names the younger partner for uncle-niece and the anchored partner for cousins in the side prompt", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const withPartner = addInterviewPartner(base, probandId);
    const labeled: CanvasData = {
      ...withPartner.canvas,
      nodes: withPartner.canvas.nodes.map((n) => (n.id === withPartner.createdId ? { ...n, label: "Anna" } : n)),
    };

    function Harness({ initial }: { initial: CanvasData }) {
      const [canvas, setCanvas] = useState<CanvasData>(initial);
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

    const { unmount } = render(<Harness initial={labeled} />);
    fireEvent.click(screen.getByTestId(`button-how-related-${withPartner.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /Uncle–niece/i }));
    fireEvent.click(screen.getByRole("button", { name: /Proband/i }));
    expect(screen.getByText("Through Anna's mother's or father's side?")).toBeInTheDocument();
    unmount();

    // Cousins: anchored partner is proband (depth 2 >= partner depth 0), labeled "Proband"
    render(<Harness initial={labeled} />);
    fireEvent.click(screen.getByTestId(`button-how-related-${withPartner.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /^First cousins$/i }));
    expect(screen.getByText("Through Proband's mother's or father's side?")).toBeInTheDocument();
  });

  it("falls back to 'this person' when side owner is the card's unlabelled person and 'the partner' when it is the partner", () => {
    const { canvas: base, probandId } = seedBaseFamily();
    const withSis = addInterviewSibling(base, probandId, "female");
    const withPartner = addInterviewPartner(withSis.canvas, withSis.createdId);
    const scenarioCanvas: CanvasData = {
      ...withPartner.canvas,
      nodes: withPartner.canvas.nodes.map((n) => (n.id === withPartner.createdId ? { ...n, label: "Alex" } : n)),
    };

    function SisterHarness() {
      const [canvas, setCanvas] = useState<CanvasData>(scenarioCanvas);
      const sister = canvas.nodes.find((n) => n.id === withSis.createdId)!;
      const partner = canvas.nodes.find((n) => n.id === withPartner.createdId)!;
      return (
        <RelationshipModalPopover
          canvas={canvas}
          node={sister}
          partner={partner}
          onUpdateCanvas={(updater) => setCanvas(updater)}
        />
      );
    }

    render(<SisterHarness />);
    fireEvent.click(screen.getByTestId(`button-how-related-${withPartner.createdId}`));
    fireEvent.click(screen.getByRole("button", { name: /Uncle–niece/i }));
    fireEvent.click(screen.getByRole("button", { name: "Alex" }));
    expect(screen.getByText("Through this person's mother's or father's side?")).toBeInTheDocument();
  });
});

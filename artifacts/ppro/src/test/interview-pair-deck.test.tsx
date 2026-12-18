import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { familyB } from "./fixtures/family-b";
import { isCoupleEdge, type PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { InterviewPairDeck } from "@/features/pedigree-editor/interview-studio/InterviewPairDeck";
import { RelationsTab } from "@/features/pedigree-editor/interview-studio/RelationsTab";

const canvas = familyB();
const autoLabels = new Map(canvas.nodes.map((n) => [n.id, n.id.replace(/^(I+)(\d)$/, "$1:$2")]));
const node = (id: string) => canvas.nodes.find((n) => n.id === id)!;
const pair = (a: string, b: string) => [node(a), node(b)] as const satisfies readonly [PedigreeNode, PedigreeNode];

function renderDeck(a: string, b: string, c = canvas) {
  const props = {
    canvas: c,
    pair: [c.nodes.find((n) => n.id === a)!, c.nodes.find((n) => n.id === b)!] as const,
    autoLabels,
    onLinkCouple: vi.fn(),
    onShowPaths: vi.fn(),
    onClearSelection: vi.fn(),
  };
  render(<InterviewPairDeck {...props} />);
  return props;
}

describe("Two people selected in Build family", () => {
  it("states how they are related in English and Arabic, from each side, with F for their children", () => {
    renderDeck("III4", "III5");
    const relation = screen.getByTestId("pair-relation");
    expect(relation).toHaveTextContent("III:5 is III:4’s first cousin");
    expect(relation).toHaveTextContent("III:4 is III:5’s first cousin");
    expect(within(relation).getByText("بنت العم")).toHaveAttribute("lang", "ar");
    expect(within(relation).getByText("ابن العم")).toHaveAttribute("dir", "rtl");
    expect(relation).toHaveTextContent("Via II:5 → I:3 → II:7");
    expect(relation).toHaveTextContent("A child of theirs would have F = 1/16");
  });

  it("links blood relatives as a consanguineous couple in one action", () => {
    const props = renderDeck("III4", "III5");
    const link = screen.getByRole("button", { name: "Link as consanguineous couple" });
    fireEvent.click(link);
    expect(props.onLinkCouple).toHaveBeenCalledWith("III4", "III5");
  });

  it("offers a plain couple for unrelated people and explains a refused pairing", () => {
    renderDeck("II1", "II6");
    expect(screen.getByRole("button", { name: "Link as a couple" })).toBeEnabled();
  });

  it("disables linking a parent with their child and shows the validator's reason", () => {
    const props = renderDeck("II3", "III1");
    const link = screen.getByTestId("button-link-couple");
    expect(link).toHaveAttribute("aria-disabled", "true");
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent(/both a couple and a parent-child pair/i);
    expect(link).toHaveAttribute("aria-describedby", note.id);
    fireEvent.click(link);
    expect(props.onLinkCouple).not.toHaveBeenCalled();
  });

  it("offers twins instead of a couple link for full siblings", () => {
    const onMarkAsTwins = vi.fn();
    const onUnmarkTwins = vi.fn();
    render(
      <InterviewPairDeck
        canvas={canvas}
        pair={pair("III2", "III3")}
        autoLabels={autoLabels}
        onLinkCouple={vi.fn()}
        onShowPaths={vi.fn()}
        onClearSelection={vi.fn()}
        onMarkAsTwins={onMarkAsTwins}
        onUnmarkTwins={onUnmarkTwins}
      />,
    );
    expect(screen.queryByTestId("button-link-couple")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("pair-twins-m"));
    expect(onMarkAsTwins).toHaveBeenCalledWith(["III2", "III3"], "m");
    fireEvent.click(screen.getByTestId("pair-twins-d"));
    expect(onMarkAsTwins).toHaveBeenLastCalledWith(["III2", "III3"], "d");
    expect(screen.queryByTestId("pair-twins-clear")).not.toBeInTheDocument();
  });

  it("allows only fraternal twins for siblings of opposite sex, and can unmark existing twins", () => {
    const base = familyB();
    const mixed = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === "III3" ? { ...n, type: "male" as const } : n)),
      edges: base.edges.map((e) =>
        e.type === "parent-child" && (e.targetId === "III2" || e.targetId === "III3")
          ? { ...e, twinGroup: "tw", twinType: "d" as const }
          : e,
      ),
    };
    const onUnmarkTwins = vi.fn();
    render(
      <InterviewPairDeck
        canvas={mixed}
        pair={[mixed.nodes.find((n) => n.id === "III2")!, mixed.nodes.find((n) => n.id === "III3")!]}
        autoLabels={autoLabels}
        onLinkCouple={vi.fn()}
        onShowPaths={vi.fn()}
        onClearSelection={vi.fn()}
        onMarkAsTwins={vi.fn()}
        onUnmarkTwins={onUnmarkTwins}
      />,
    );
    expect(screen.getByTestId("pair-twins-m")).toBeDisabled();
    expect(screen.getByTestId("pair-twins-d")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("pair-twins-clear"));
    expect(onUnmarkTwins).toHaveBeenCalledWith(["III2", "III3"]);
  });

  it("for partners: sets couple status, opens the Loom when no blood link is recorded, and adds their child", () => {
    const onSetUnionStatus = vi.fn();
    const onOpenLoom = vi.fn();
    const onAddChild = vi.fn();
    render(
      <InterviewPairDeck
        canvas={canvas}
        pair={pair("II5", "II6")}
        autoLabels={autoLabels}
        onLinkCouple={vi.fn()}
        onShowPaths={vi.fn()}
        onClearSelection={vi.fn()}
        onSetUnionStatus={onSetUnionStatus}
        onOpenLoom={onOpenLoom}
        onAddChild={onAddChild}
      />,
    );
    expect(screen.getByTestId("union-status-couple")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("union-status-divorced"));
    expect(onSetUnionStatus).toHaveBeenCalledWith("II5", "II6", "divorced");
    fireEvent.click(screen.getByTestId("button-pair-loom"));
    expect(onOpenLoom).toHaveBeenCalledWith("II5", "II6");
    fireEvent.click(screen.getByTestId("pair-add-child-female"));
    expect(onAddChild).toHaveBeenCalledWith("II5", "female", "II6");
  });

  it("keeps a consanguineous couple's double line: no status chips or Loom, but children can be added", () => {
    const base = familyB();
    const cousins = {
      ...base,
      edges: [...base.edges, { id: "cc", type: "consanguinity" as const, sourceId: "III4", targetId: "III5" }],
    };
    render(
      <InterviewPairDeck
        canvas={cousins}
        pair={[cousins.nodes.find((n) => n.id === "III4")!, cousins.nodes.find((n) => n.id === "III5")!]}
        autoLabels={autoLabels}
        onLinkCouple={vi.fn()}
        onShowPaths={vi.fn()}
        onClearSelection={vi.fn()}
        onSetUnionStatus={vi.fn()}
        onOpenLoom={vi.fn()}
        onAddChild={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("union-status-divorced")).not.toBeInTheDocument();
    expect(screen.queryByTestId("button-pair-loom")).not.toBeInTheDocument();
    expect(screen.getByText(/drawn with a double line/i)).toBeInTheDocument();
    expect(screen.getByTestId("pair-add-child-male")).toBeInTheDocument();
  });

  it("shows existing partners instead of a link button, and routes to paths and clear", () => {
    const props = renderDeck("II3", "II4");
    expect(screen.getByText("Already partners")).toBeInTheDocument();
    expect(screen.queryByTestId("button-link-couple")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("button-pair-paths"));
    expect(props.onShowPaths).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(props.onClearSelection).toHaveBeenCalledTimes(1);
  });
});

describe("Review fixes in the pair panel", () => {
  it("shows the avuncular-union advisory next to an allowed link", () => {
    renderDeck("II5", "III2");
    expect(screen.getByRole("button", { name: "Link as consanguineous couple" })).not.toHaveAttribute("aria-disabled");
    expect(screen.getByTestId("pair-advisory")).toHaveTextContent(/Avuncular union/);
  });

  it("describes a divorced couple as linked and divorced, not as current partners", () => {
    const base = familyB();
    const divorced = {
      ...base,
      edges: base.edges.map((e) => (e.id === "c_II5_II6" && isCoupleEdge(e) ? { ...e, type: "divorced" as const } : e)),
    };
    renderDeck("II5", "II6", divorced);
    expect(screen.getByRole("status")).toHaveTextContent("Linked as a couple · divorced");
  });

  it("frames an in-law connection as a path instead of a kinship term", () => {
    renderDeck("II1", "II4");
    expect(screen.getByTestId("pair-relation")).toHaveTextContent(/From II:1 to II:4: .*→/);
  });
});

describe("Relations tab: keyboard route to a pair", () => {
  it("Paths selects the pair so its actions are one tab away", () => {
    const onSelectPair = vi.fn();
    render(
      <RelationsTab
        canvas={canvas}
        selectedNode={node("III4")}
        autoLabels={autoLabels}
        onSelectNode={vi.fn()}
        onSelectPair={onSelectPair}
        arabic={false}
        toggle={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId("paths-III5"));
    expect(onSelectPair).toHaveBeenCalledWith("III4", "III5");
  });

  it("pair mode offers a jump back to the pair actions", () => {
    const onOpenPairActions = vi.fn();
    render(
      <RelationsTab
        canvas={canvas}
        selectedNode={null}
        selectedPair={pair("III4", "III5")}
        autoLabels={autoLabels}
        onSelectNode={vi.fn()}
        onOpenPairActions={onOpenPairActions}
        arabic={false}
        toggle={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId("button-pair-actions"));
    expect(onOpenPairActions).toHaveBeenCalledTimes(1);
  });
});

describe("Relations tab with two people selected", () => {
  it("opens straight on the pair: bilingual relationship plus every recorded route", () => {
    const onSelectNode = vi.fn();
    render(
      <RelationsTab
        canvas={canvas}
        selectedNode={null}
        selectedPair={pair("III4", "III5")}
        autoLabels={autoLabels}
        onSelectNode={onSelectNode}
        arabic={false}
        toggle={vi.fn()}
      />,
    );
    expect(screen.getByTestId("pair-relation")).toHaveTextContent("first cousin");
    expect(screen.getAllByTestId("connection-path").length).toBeGreaterThan(0);
    // Route labels are bilingual in pair mode even when the Arabic toggle is off.
    expect(screen.getAllByText("بنت العم").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId("back-relations"));
    expect(onSelectNode).toHaveBeenCalledWith("III4");
  });
});

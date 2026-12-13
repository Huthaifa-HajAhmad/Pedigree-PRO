import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { AddSiblingDialog } from "@/features/pedigree-editor/overlay/AddSiblingDialog";
import { ContextMenu } from "@/features/pedigree-editor/overlay/ContextMenu";
import { makeSibling, sexSummary } from "@/features/pedigree-editor/overlay/add-sibling/types";
import { TabBar } from "@/features/pedigree-editor/panels/TabBar";
import { TabPickerPopover } from "@/features/pedigree-editor/panels/TabPickerPopover";

vi.mock("@workspace/api-client-react", () => ({
  useListPedigrees: () => ({
    data: [
      {
        id: 1,
        title: "Alpha Family",
        patient_id: null,
        node_count: 4,
        version_count: 1,
        creator_key: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: 2,
        title: "Beta Cascade",
        patient_id: null,
        node_count: 6,
        version_count: 2,
        creator_key: null,
        created_at: "",
        updated_at: "",
      },
    ],
    isLoading: false,
  }),
  useListPatients: () => ({ data: [], isLoading: false }),
  useListProfiles: () => ({ data: [], isLoading: false }),
  useCreatePedigree: () => ({ mutate: vi.fn(), isPending: false }),
  queryKeys: { pedigrees: ["pedigrees"] },
  getProfilePrivateKey: vi.fn().mockResolvedValue(null),
  validatePproExport: vi.fn(),
}));

function mkNode(id: string, type: PedigreeNode["type"], extra: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 200,
    y: 120,
    ...extra,
  };
}

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe("AddSiblingDialog audit fixes & overhaul", () => {
  it("preserves the source anchor node when deleting a staged sibling", () => {
    const source = mkNode("n_src", "female", { label: "Proband", proband: true });
    const onConfirm = vi.fn();

    render(<AddSiblingDialog sourceNode={source} onConfirm={onConfirm} onCancel={vi.fn()} />);

    // Add a brother so there are 2 staged siblings + 1 source anchor
    fireEvent.click(screen.getByTestId("quick-add-brother"));
    expect(screen.getByTestId("sibship-node-source")).toBeInTheDocument();

    // Remove Sibling #1 — previously this bug deleted the source anchor too!
    fireEvent.click(screen.getAllByLabelText("Remove sibling 1")[0]!);

    expect(screen.getByTestId("sibship-node-source")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("confirm-add-siblings"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const submitted = onConfirm.mock.calls[0]![0] as Array<{ id: string; isSource?: boolean }>;
    expect(submitted.some((s) => s.isSource && s.id === "n_src")).toBe(true);
    expect(submitted).toHaveLength(2);
  });

  it("includes pregnancy and SAB counts in sexSummary", () => {
    const list = [makeSibling("male"), makeSibling("female"), makeSibling("pregnancy"), makeSibling("sab")];
    expect(sexSummary(list)).toBe("1M · 1F · 1P · 1 SAB");
  });

  it("supports keyboard-accessible reordering without accidental Enter submission", () => {
    const source = mkNode("n_src", "male", { label: "II:1" });
    const onConfirm = vi.fn();

    render(<AddSiblingDialog sourceNode={source} onConfirm={onConfirm} onCancel={vi.fn()} />);

    // Reorder from the sibship strip with the keyboard: move Sibling #1 before the current individual
    fireEvent.keyDown(screen.getByTestId("sibship-node-1"), { key: "ArrowLeft" });
    // Pressing plain Enter on a button should NOT accidentally submit the modal
    fireEvent.keyDown(screen.getByTestId("quick-add-sister"), { key: "Enter" });
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("confirm-add-siblings"));
    const submitted = onConfirm.mock.calls[0]![0] as Array<{ isSource?: boolean }>;
    expect(submitted[0]?.isSource).toBeFalsy();
    expect(submitted[1]?.isSource).toBe(true);
  });

  it("supports 1-click inline sex and clinical status toggles in Option C rows", () => {
    const source = mkNode("n_src", "female", { label: "Proband" });
    const onConfirm = vi.fn();

    render(<AddSiblingDialog sourceNode={source} onConfirm={onConfirm} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByLabelText("Male for sibling 1"));
    fireEvent.click(screen.getByLabelText("Affected for sibling 1"));
    fireEvent.click(screen.getByLabelText("Deceased for sibling 1"));

    fireEvent.click(screen.getByTestId("confirm-add-siblings"));
    const submitted = onConfirm.mock.calls[0]![0] as Array<{
      isSource?: boolean;
      type: string;
      affected: boolean;
      deceased: boolean;
    }>;
    const added = submitted.find((s) => !s.isSource)!;
    expect(added.type).toBe("male");
    expect(added.affected).toBe(true);
    expect(added.deceased).toBe(true);
  });
});

describe("TabBar & TabPickerPopover redesign & fixes", () => {
  it("supports middle-click tab close and preserves exact Saved status text", () => {
    const onCloseTab = vi.fn();
    render(
      <TabBar
        tabs={[
          { id: 1, title: "Alpha Family" },
          { id: 2, title: "Beta Cascade" },
        ]}
        currentId={1}
        showTabPicker={false}
        onToggleTabPicker={vi.fn()}
        onCloseTabPicker={vi.fn()}
        onCloseTab={onCloseTab}
        onRenameTab={vi.fn()}
        onNavigate={vi.fn()}
        onOpenTab={vi.fn()}
        onDeletePedigree={vi.fn()}
        saveStatus="saved"
      />,
    );

    expect(screen.getByText("Saved")).toBeInTheDocument();
    const tab2 = screen.getByRole("tab", { name: /Beta Cascade/i });
    // Close button is a sibling of role="tab" (no nested interactive element)
    expect(tab2.querySelector("button")).toBeNull();
    // Bare Delete on a focused tab must NOT close the tab (prevents collision with canvas delete)
    fireEvent.keyDown(tab2, { key: "Delete" });
    expect(onCloseTab).not.toHaveBeenCalled();

    fireEvent(tab2, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(onCloseTab).toHaveBeenCalledWith(2);
  });

  it("allows switching to an already-open non-current pedigree in TabPickerPopover and focuses search input", () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <TabPickerPopover currentId={1} openTabIds={new Set([1, 2])} onClose={onClose} onOpen={onOpen} />
      </QueryClientProvider>,
    );

    const searchInput = screen.getByPlaceholderText("Search pedigrees…");
    expect(document.activeElement).toBe(searchInput);

    const betaBtn = screen.getByRole("button", { name: /Beta Cascade/i });
    fireEvent.click(betaBtn);
    expect(onOpen).toHaveBeenCalledWith(2, "Beta Cascade");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ContextMenu audit fixes & redesign", () => {
  it("shows human-readable autoLabel, inline 1-click color swatches, and current-type check without N/A", () => {
    const node = mkNode("n2", "female", { affected: false });
    const edges: PedigreeEdge[] = [];
    const onSetNodeColor = vi.fn();
    const onClose = vi.fn();

    render(
      <ContextMenu
        ctxNode={node}
        canvasEdges={edges}
        canvasNodes={[node]}
        position={{ x: 120, y: 120 }}
        autoLabel="I:2"
        onClose={onClose}
        onSetNodeType={vi.fn()}
        onToggleNodeProp={vi.fn()}
        onAddContextNode={vi.fn()}
        onDeleteSelected={vi.fn()}
        onSetLinkMode={vi.fn()}
        onOpenColorPicker={vi.fn()}
        onSetNodeColor={onSetNodeColor}
      />,
    );

    expect(screen.getByText("I:2 · Female")).toBeInTheDocument();

    // Expand Set Type flyout — Female is current so it should NOT be marked aria-disabled or N/A
    fireEvent.click(screen.getByRole("menuitem", { name: /Set Type/i }));
    const femaleItem = screen.getByRole("menuitem", { name: "Female" });
    expect(femaleItem).not.toHaveAttribute("aria-disabled", "true");
    expect(femaleItem.textContent).not.toContain("N/A");

    // Clicking backdrop dismisses the whole menu in ONE click even when flyout is open
    fireEvent.click(screen.getByTestId("context-menu-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies inline clinical swatch in one click", () => {
    const node = mkNode("n2", "male");
    const onSetNodeColor = vi.fn();
    const onClose = vi.fn();

    render(
      <ContextMenu
        ctxNode={node}
        canvasEdges={[]}
        canvasNodes={[node]}
        position={{ x: 100, y: 100 }}
        onClose={onClose}
        onSetNodeType={vi.fn()}
        onToggleNodeProp={vi.fn()}
        onAddContextNode={vi.fn()}
        onDeleteSelected={vi.fn()}
        onSetLinkMode={vi.fn()}
        onOpenColorPicker={vi.fn()}
        onSetNodeColor={onSetNodeColor}
      />,
    );

    fireEvent.click(screen.getByTestId("ctx-swatch-2563eb"));
    expect(onSetNodeColor).toHaveBeenCalledWith("n2", "#2563eb");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens Connect flyout submenu and triggers couple link mode", () => {
    const node = mkNode("n2", "male");
    const onSetLinkMode = vi.fn();
    const onClose = vi.fn();

    render(
      <ContextMenu
        ctxNode={node}
        canvasEdges={[]}
        canvasNodes={[node]}
        position={{ x: 100, y: 100 }}
        onClose={onClose}
        onSetNodeType={vi.fn()}
        onToggleNodeProp={vi.fn()}
        onAddContextNode={vi.fn()}
        onDeleteSelected={vi.fn()}
        onSetLinkMode={onSetLinkMode}
        onOpenColorPicker={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("menuitem", { name: /^Connect$/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Couple link/i }));
    expect(onSetLinkMode).toHaveBeenCalledWith("couple", "n2");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("supports full keyboard navigation inside flyouts and across quick color swatches", () => {
    const node = mkNode("n2", "female", { affected: false });
    const onClose = vi.fn();

    render(
      <ContextMenu
        ctxNode={node}
        canvasEdges={[]}
        canvasNodes={[node]}
        position={{ x: 100, y: 100 }}
        onClose={onClose}
        onSetNodeType={vi.fn()}
        onToggleNodeProp={vi.fn()}
        onAddContextNode={vi.fn()}
        onDeleteSelected={vi.fn()}
        onSetLinkMode={vi.fn()}
        onOpenColorPicker={vi.fn()}
        onSetNodeColor={vi.fn()}
      />,
    );

    // Quick color swatches & "More…" are keyboard-accessible menuitems
    expect(screen.getByTestId("ctx-more-colors")).toHaveAttribute("role", "menuitem");
    expect(screen.getByTestId("ctx-swatch-2563eb")).toHaveAttribute("role", "menuitem");

    // Open Set Type flyout via ArrowRight
    const setTypeBtn = screen.getByRole("menuitem", { name: /Set Type/i });
    setTypeBtn.focus();
    fireEvent.keyDown(setTypeBtn, { key: "ArrowRight" });

    const maleItem = screen.getByRole("menuitem", { name: "Male" });
    const femaleItem = screen.getByRole("menuitem", { name: "Female" });
    expect(document.activeElement).toBe(maleItem);

    // ArrowDown moves focus inside the flyout
    fireEvent.keyDown(maleItem, { key: "ArrowDown" });
    expect(document.activeElement).toBe(femaleItem);

    // ArrowLeft closes the flyout and returns focus to the Set Type trigger
    fireEvent.keyDown(femaleItem, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(setTypeBtn);
    expect(onClose).not.toHaveBeenCalled();
  });
});

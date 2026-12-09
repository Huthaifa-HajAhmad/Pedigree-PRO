import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NodeGroup } from "@/features/pedigree-editor/toolbar/groups/NodeGroup";
import { SidePanelDrawer } from "@/features/pedigree-editor/canvas-body/SidePanelDrawer";
import { RiskSettingsProvider } from "@/features/pedigree-editor/context/RiskSettingsContext";

// Counts how often the version history module is evaluated. A static import evaluates it as soon as the drawer loads.
const versionHistoryLoads = vi.hoisted(() => vi.fn());

vi.mock("@/features/pedigree-editor/panels/VersionHistoryPanel", () => {
  versionHistoryLoads();
  return { VersionHistoryPanel: () => null };
});

type DrawerProps = Parameters<typeof SidePanelDrawer>[0];

function drawerProps(overrides: Partial<DrawerProps>): DrawerProps {
  const noop = () => {};
  return {
    sidePanelWidth: 320,
    onResizeMouseDown: noop,
    isPropertiesPanelOpen: false,
    showSettings: false,
    showRiskPanel: false,
    showValidation: false,
    showVersions: false,
    selectedIds: new Set<string>(),
    canvasNodes: [],
    canvasEdges: [],
    canvasAnnotations: [],
    selectedAnnotationId: null,
    onUpdateSelectedNode: noop,
    onBulkUpdate: noop,
    onDeleteSelected: noop,
    onAddAnnotation: noop,
    onUpdateAnnotation: noop,
    onDeleteAnnotation: noop,
    onSelectAnnotation: noop,
    onAlignSelected: noop,
    onDistributeSelected: noop,
    onCloseSettings: noop,
    canvas: { nodes: [], edges: [], annotations: [] },
    riskMode: "AR",
    onRiskModeChange: noop,
    onCloseRiskPanel: noop,
    validation: null,
    expandedIssueId: null,
    onToggleIssue: noop,
    onFocusIssue: noop,
    onCloseValidation: noop,
    onCloseVersions: noop,
    ...overrides,
  };
}

describe("Wizard dialog after lazy loading", () => {
  it("is not shown until the Wizard button is pressed", () => {
    render(
      <NodeGroup
        addNode={vi.fn()}
        updateCanvas={vi.fn()}
        canvasNodes={[]}
        openConfirm={vi.fn()}
        runAutoLayout={vi.fn()}
      />,
    );
    expect(screen.queryByText("Pedigree Auto-Builder Wizard")).toBeNull();
  });

  it("opens once its code has loaded", async () => {
    render(
      <NodeGroup
        addNode={vi.fn()}
        updateCanvas={vi.fn()}
        canvasNodes={[]}
        openConfirm={vi.fn()}
        runAutoLayout={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedigree wizard builder" }));
    expect(await screen.findByText("Pedigree Auto-Builder Wizard", {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe("Risk panel after lazy loading", () => {
  it("is not rendered when the risk panel is closed", () => {
    render(<RiskSettingsProvider><SidePanelDrawer {...drawerProps({ showRiskPanel: false })} /></RiskSettingsProvider>);
    expect(screen.queryByLabelText("Population Carrier Rate")).toBeNull();
  });

  it("renders once the risk panel is opened", async () => {
    render(<RiskSettingsProvider><SidePanelDrawer {...drawerProps({ showRiskPanel: true, riskMode: "AR" })} /></RiskSettingsProvider>);
    expect(await screen.findByLabelText("Population Carrier Rate", {}, { timeout: 5000 })).toBeTruthy();
  });
});

describe("Version history panel after lazy loading", () => {
  it("is not loaded while the version panel is closed", () => {
    render(<RiskSettingsProvider><SidePanelDrawer {...drawerProps({ showVersions: false })} /></RiskSettingsProvider>);
    expect(versionHistoryLoads).not.toHaveBeenCalled();
  });

  it("loads once the version panel is opened", async () => {
    render(<RiskSettingsProvider><SidePanelDrawer {...drawerProps({ showVersions: true })} /></RiskSettingsProvider>);
    await waitFor(() => expect(versionHistoryLoads).toHaveBeenCalled(), { timeout: 5000 });
  });
});

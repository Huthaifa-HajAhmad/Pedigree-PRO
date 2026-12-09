import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";

const mockEditor = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));

vi.mock("@/features/pedigree-editor/context", () => ({
  usePedigreeEditor: () => mockEditor.current,
}));

// jsdom has no layout, so the virtualizer would render no rows. Render every row instead.
vi.mock("@tanstack/react-virtual", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 92,
    getVirtualItems: () => Array.from({ length: count }, (_, index) => ({ index, start: index * 92 })),
  }),
}));

import { VersionHistoryPanel } from "@/features/pedigree-editor/panels/VersionHistoryPanel";

/** Rows as `list_versions` returns them: metadata and counts, no canvas. */
const listedVersions = [
  {
    id: 12, pedigree_id: 1, version_number: 3, label: "Clinic visit", canvas_hash: "h3", thumbnail: null,
    saver_key: null, saver_signature: null, nodes_count: 4, couple_count: 2, created_at: "2026-11-02T09:30:00Z",
  },
  {
    id: 11, pedigree_id: 1, version_number: 2, label: null, canvas_hash: "h2", thumbnail: null,
    saver_key: null, saver_signature: null, nodes_count: 1, couple_count: 0, created_at: "2026-11-01T09:30:00Z",
  },
];

function setEditor(overrides: Record<string, unknown> = {}) {
  mockEditor.current = {
    state: { isPreviewMode: false, previewVersionId: null, showVisualDiff: false },
    dispatch: vi.fn(),
    ops: {
      handleSaveVersion: vi.fn(),
      handleRestoreVersion: vi.fn(),
      handleDeleteVersion: vi.fn(),
      handlePreviewVersion: vi.fn(),
    },
    versions: listedVersions,
    versionsLoading: false,
    profiles: [],
    ...overrides,
  };
}

describe("VersionHistoryPanel timeline", () => {
  beforeEach(() => {
    setEditor();
  });

  it("renders one row per saved version with its member and family counts", () => {
    render(<VersionHistoryPanel onClose={() => {}} />);

    const row = screen.getByTestId("version-12");
    expect(within(row).getByText("Clinic visit")).toBeInTheDocument();
    expect(within(row).getByText("Family tree: 4 members, 2 nuclear families")).toBeInTheDocument();
    expect(screen.getByTestId("version-11")).toBeInTheDocument();
  });

  it("asks the editor to load a version's canvas when its row is clicked", () => {
    const ctx = mockEditor.current as { ops: { handlePreviewVersion: ReturnType<typeof vi.fn> } };
    render(<VersionHistoryPanel onClose={() => {}} />);

    fireEvent.click(within(screen.getByTestId("version-11")).getByText("Session v2"));

    expect(ctx.ops.handlePreviewVersion).toHaveBeenCalledWith(11);
  });

  it("restores a version from its row without opening the preview", () => {
    const ctx = mockEditor.current as { ops: { handleRestoreVersion: ReturnType<typeof vi.fn>; handlePreviewVersion: ReturnType<typeof vi.fn> } };
    render(<VersionHistoryPanel onClose={() => {}} />);

    fireEvent.click(within(screen.getByTestId("version-12")).getByRole("button", { name: "Restore this session" }));

    expect(ctx.ops.handleRestoreVersion).toHaveBeenCalledWith(12);
    expect(ctx.ops.handlePreviewVersion).not.toHaveBeenCalled();
  });

  it("restores the version being previewed from the preview footer", () => {
    setEditor({ state: { isPreviewMode: true, previewVersionId: 11, showVisualDiff: false } });
    const ctx = mockEditor.current as { ops: { handleRestoreVersion: ReturnType<typeof vi.fn> } };
    render(<VersionHistoryPanel onClose={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Restore" }));

    expect(ctx.ops.handleRestoreVersion).toHaveBeenCalledWith(11);
  });

  it("shows the empty state when there are no versions", () => {
    setEditor({ versions: [] });
    render(<VersionHistoryPanel onClose={() => {}} />);

    expect(screen.getByText("No sessions saved yet.")).toBeInTheDocument();
  });
});

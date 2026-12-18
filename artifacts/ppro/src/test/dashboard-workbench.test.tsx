import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PedigreeWorkbench } from "@/components/dashboard/PedigreeWorkbench";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

function person(id: string, type: PedigreeNode["type"], x: number, label = ""): PedigreeNode {
  return {
    id,
    type,
    x,
    y: 120,
    label,
    age: "",
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
  };
}

function summary(id: number, title: string, updated_at: string, node_count: number): PedigreeSummary {
  return {
    id,
    title,
    patient_id: null,
    node_count,
    version_count: id,
    creator_key: null,
    created_at: updated_at,
    updated_at,
  };
}

const older = summary(1, "Older family", "2026-12-10 09:00:00", 2);
const newer = { ...summary(2, "Newer family", "2026-12-12 09:00:00", 3), patient_id: 7 };
const empty = summary(3, "Empty family", "2026-12-01 09:00:00", 0);
const broken = summary(4, "Broken family", "2026-11-01 09:00:00", 5);

const couple = [{ id: "c1", type: "couple", sourceId: "a", targetId: "b" }];
const canvases: Record<number, object> = {
  1: { nodes: [{ ...person("a", "male", 100), affected: true }, person("b", "female", 200)], edges: couple },
  // "Nadia" has no link to anyone, which the pedigree checks report.
  2: {
    nodes: [person("a", "male", 100), person("b", "female", 200), person("c", "female", 400, "Nadia")],
    edges: couple,
  },
  3: { nodes: [], edges: [] },
};

const refetch = vi.fn();
vi.mock("@workspace/api-client-react", () => ({
  useGetPedigree: (id: number) =>
    id in canvases
      ? { data: { id, canvas_data: JSON.stringify(canvases[id]) }, isError: false, refetch }
      : { data: undefined, isError: true, refetch },
}));
vi.mock("@/components/ImportDialog", () => ({
  ImportDialog: ({ children }: { children: React.ReactNode }) => children,
}));

const patient = { id: 7, first_name: "Elena", last_name: "Vance" } as Patient;

function setWide(wide: boolean) {
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    matches: wide,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function renderWorkbench(pedigrees = [older, newer, empty, broken]) {
  const onOpenPedigree = vi.fn();
  render(
    <PedigreeWorkbench
      pedigrees={pedigrees}
      patientsById={new Map([[7, patient]])}
      isLoading={false}
      onOpenPedigree={onOpenPedigree}
      onNewPedigree={vi.fn()}
      belowList={null}
      belowPreview={null}
    />,
  );
  return { onOpenPedigree };
}

const preview = () => screen.getByTestId("pedigree-preview");
/** A real mouse click reports detail 1; pressing Enter on a link reports detail 0. */
const mouseClick = (id: number) => fireEvent.click(screen.getByTestId(`recent-pedigree-${id}`), { detail: 1 });

describe("PedigreeWorkbench on a wide screen", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    setWide(true);
  });

  it("previews the most recently edited pedigree first", () => {
    renderWorkbench();
    expect(within(preview()).getByRole("heading", { name: "Newer family" })).toBeInTheDocument();
    expect(within(preview()).getByText("Elena Vance")).toBeInTheDocument();
    expect(within(preview()).getByRole("link", { name: /open pedigree/i })).toHaveAttribute("href", "/pedigrees/2");
    expect(screen.getByTestId("recent-pedigree-2")).toHaveAttribute("aria-current", "true");
  });

  it("selects on one click without leaving the dashboard, and opens on double-click", () => {
    const { onOpenPedigree } = renderWorkbench();

    mouseClick(1);
    expect(within(preview()).getByRole("heading", { name: "Older family" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
    expect(onOpenPedigree).not.toHaveBeenCalled();

    fireEvent.doubleClick(screen.getByTestId("recent-pedigree-1"));
    expect(window.location.pathname).toBe("/pedigrees/1");
    expect(onOpenPedigree).toHaveBeenCalledWith(1, "Older family");
  });

  it("opens the focused row with Enter", () => {
    const { onOpenPedigree } = renderWorkbench();
    fireEvent.click(screen.getByTestId("recent-pedigree-1"), { detail: 0 });
    expect(window.location.pathname).toBe("/pedigrees/1");
    expect(onOpenPedigree).toHaveBeenCalledWith(1, "Older family");
  });

  it("lists issues with the person's name, and says what a clean result covers", () => {
    renderWorkbench();
    const row = within(preview()).getByRole("row", { name: /no connections/i });
    expect(within(row).getByText("Nadia")).toBeInTheDocument();

    mouseClick(1);
    expect(within(preview()).getByText(/no structure issues found/i)).toBeInTheDocument();
  });

  it("does not report an empty or unreadable pedigree as free of issues", () => {
    renderWorkbench();
    mouseClick(3);
    expect(within(preview()).getByText(/no one in this pedigree yet/i)).toBeInTheDocument();
    expect(within(preview()).queryByText(/no structure issues found/i)).not.toBeInTheDocument();

    mouseClick(4);
    expect(within(preview()).getByRole("alert")).toHaveTextContent(/could not load/i);
    expect(within(preview()).queryByText(/no structure issues found/i)).not.toBeInTheDocument();
    fireEvent.click(within(preview()).getByRole("button", { name: /try again/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows how many people are marked affected in each row", () => {
    renderWorkbench();
    expect(screen.getByTestId("recent-pedigree-1")).toHaveTextContent("1 affected");
    expect(screen.getByTestId("recent-pedigree-2")).toHaveTextContent("None marked affected");
    expect(screen.getByTestId("recent-pedigree-4")).not.toHaveTextContent(/affected/);
  });

  it("splits the list by whether a patient is linked, and moves the preview along", () => {
    renderWorkbench();
    fireEvent.click(screen.getByRole("button", { name: /no patient 3/i }));
    expect(screen.queryByTestId("recent-pedigree-2")).not.toBeInTheDocument();
    expect(within(preview()).getByRole("heading", { name: "Older family" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /with patient 1/i }));
    expect(within(preview()).getByRole("heading", { name: "Newer family" })).toBeInTheDocument();
  });
});

describe("PedigreeWorkbench on a narrow screen", () => {
  it("shows only the list, and one tap opens the pedigree", () => {
    window.history.replaceState(null, "", "/");
    setWide(false);
    const { onOpenPedigree } = renderWorkbench();
    expect(screen.queryByTestId("pedigree-preview")).not.toBeInTheDocument();

    mouseClick(1);
    expect(window.location.pathname).toBe("/pedigrees/1");
    expect(onOpenPedigree).toHaveBeenCalledWith(1, "Older family");
  });
});

describe("ReadOnlyCanvas", () => {
  it("centres a family smaller than the minimum view", () => {
    const { container } = render(
      <ReadOnlyCanvas
        canvas={{ nodes: [person("a", "male", 100), person("b", "female", 200)], edges: [], annotations: [] }}
      />,
    );
    const [x, y, w, h] = container.querySelector("svg[viewBox]")!.getAttribute("viewBox")!.split(" ").map(Number);
    expect(x! + w! / 2).toBeCloseTo(150);
    expect(y! + h! / 2).toBeCloseTo(120);
  });
});

import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { ConnectionExplorer } from "@/features/pedigree-editor/interview-studio/ConnectionExplorer";
import { connectionBatches } from "@/features/pedigree-editor/interview-studio/family-relations";
import { AgeKeypadPopover } from "@/features/pedigree-editor/panels/family-interview/AgeKeypadPopover";
import { FeatureChipsEditor } from "@/features/pedigree-editor/panels/family-interview/FeatureChipsEditor";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { askAboutChildren, toggleDeceased } from "@/features/pedigree-editor/utils/interview-age";
import { buildSweepQueue } from "@/features/pedigree-editor/utils/sweep-queue";

it.each(["0", "17", "~9", "23d", "31w", "23m", "21 days", "40 weeks", "d. 19 months"])(
  "leaves out offspring for a proband aged %s",
  (age) => {
    const { canvas, probandId } = seedBaseFamily();
    const child = canvas.nodes.find((n) => n.id === probandId)!;
    child.age = age;
    const queue = buildSweepQueue(canvas);
    expect(queue.openQuestions.some((q) => q.id === "children:" + probandId)).toBe(false);
    child.age = "18";
    expect(buildSweepQueue(canvas).totalCount).toBe(queue.totalCount + 1);
  },
);
it("changes the parent age question and qualifier in both directions", () => {
  const { canvas } = seedBaseFamily();
  const mother = canvas.nodes.find((n) => n.id === "mother")!;
  const prompt = () => buildSweepQueue(canvas).openQuestions.find((q) => q.id === "age:mother")!.prompt;
  expect(prompt()).toContain("now");
  mother.deceased = true;
  expect(prompt()).toContain("died");
  const alive = toggleDeceased({ ...mother, age: "d. 51" });
  expect(alive.age).toBe("51");
  expect(toggleDeceased(alive).age).toBe("d. 51");
});
it.each([
  ["Days", "d"],
  ["Weeks", "w"],
  ["Months", "m"],
])("enters and reopens %s without converting to years", (unit, suffix) => {
  const save = vi.fn();
  const { rerender } = render(<AgeKeypadPopover age="" onChange={save} />);
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getByTestId("button-age-trigger"));
  press(unit);
  press("2");
  press("Done");
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ age: "2" + suffix }));
  rerender(<AgeKeypadPopover age={"2" + suffix} onChange={save} />);
  fireEvent.click(screen.getByTestId("button-age-trigger"));
  expect(screen.getByRole("button", { name: unit })).toHaveAttribute("aria-pressed", "true");
  press("3");
  press("Done");
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ age: "23" + suffix }));
});
it("enumerates each simple path once even across page boundaries", () => {
  const { canvas, probandId } = seedBaseFamily();
  const pages = [...connectionBatches(canvas, probandId, "mother", 1)];
  const routes = pages.flat().map((r) => r.path.map((n) => n.id).join("/"));
  expect(routes.sort()).toEqual(["father/mother", "mother"]);
  expect(pages.length).toBeGreaterThan(1);
});

it("excludes stillborn relatives from children prompts and trims leading whitespace in toggleDeceased", () => {
  const { canvas } = seedBaseFamily();
  const proband = canvas.nodes.find((n) => n.proband)!;
  expect(askAboutChildren({ ...proband, stillbirth: true, age: "" })).toBe(false);

  const spaced = toggleDeceased({ ...proband, deceased: false, age: "  d. 24" });
  expect(spaced.deceased).toBe(true);
  expect(spaced.age).toBe("d. 24");
  expect(toggleDeceased(spaced).age).toBe("24");
});

it("does not swallow Enter on focused AgeKeypadPopover buttons and reopens unknown onset age cleanly", () => {
  const onChange = vi.fn();
  render(<AgeKeypadPopover age="40" onChange={onChange} />);
  fireEvent.click(screen.getByTestId("button-age-trigger"));
  const unknownBtn = screen.getByTestId("button-age-unknown");
  unknownBtn.focus();
  const ev = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  unknownBtn.dispatchEvent(ev);
  // Enter on Unknown button must not be prevented or commit the stale "40" draft
  expect(ev.defaultPrevented).toBe(false);
  expect(onChange).not.toHaveBeenCalled();

  // FeatureChipsEditor reopening "unknown" onset age must never turn "5" into "unknown5"
  const { canvas } = seedBaseFamily();
  const node = {
    ...canvas.nodes.find((n) => n.proband)!,
    features: [{ id: "f1", text: "Seizure", onsetAge: "unknown" }],
  };
  let savedOnset: string | undefined;
  render(
    <FeatureChipsEditor
      node={node}
      familyFeatureChips={[]}
      onUpdateNode={(_, updater) => {
        savedOnset = updater(node).features?.[0]?.onsetAge;
      }}
    />,
  );
  fireEvent.click(screen.getByTestId("button-onset-trigger-0"));
  fireEvent.click(screen.getByRole("button", { name: "5" }));
  fireEvent.click(screen.getByRole("button", { name: /^Done$/ }));
  expect(savedOnset).toBe("5");
});

it("returns shortest routes first and appends pages in ConnectionExplorer without discarding earlier routes", () => {
  // Build a diamond/parallel-bridge graph with 10+ distinct routes so pagination triggers (>8 routes)
  const nodes = Array.from({ length: 12 }, (_, i) => ({
    id: `n${i}`,
    type: (i % 2 === 0 ? "male" : "female") as "male" | "female",
    affected: false,
    carrier: false,
    deceased: false,
    proband: i === 0,
    label: i === 0 ? "" : `P${i}`,
    age: "",
    x: i * 100,
    y: 100,
  }));
  const edges: Array<{ id: string; sourceId: string; targetId: string; type: "couple" | "parent-child" }> = [
    // Direct length-1 route n0 -> n11
    { id: "e_direct", sourceId: "n0", targetId: "n11", type: "couple" },
  ];
  // 10 length-2 routes n0 -> n{k} -> n11
  for (let k = 1; k <= 10; k++) {
    edges.push({ id: `ea_${k}`, sourceId: "n0", targetId: `n${k}`, type: "parent-child" });
    edges.push({ id: `eb_${k}`, sourceId: `n${k}`, targetId: "n11", type: "parent-child" });
  }
  const graph = { nodes, edges, annotations: [] };

  const firstBatch = connectionBatches(graph, "n0", "n11", 8).next().value!;
  expect(firstBatch[0]!.path.map((n) => n.id)).toEqual(["n11"]);

  render(
    <ConnectionExplorer
      canvas={graph}
      source={nodes[0]!}
      target={nodes[11]!}
      autoLabels={new Map([["n0", "I-1"]])}
      arabic={false}
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByRole("heading").textContent).toContain("Unnamed I-1");
  expect(screen.getAllByTestId("connection-path")).toHaveLength(8);
  fireEvent.click(screen.getByRole("button", { name: /Find more paths/i }));
  // Routes #1..#8 stay mounted alongside newly appended routes
  expect(screen.getAllByTestId("connection-path").length).toBeGreaterThan(8);
});

it("keeps every route beyond 25,000 pending branches, including after pauses", () => {
  const { canvas } = seedBaseFamily();
  const node = canvas.nodes[0]!;
  const bridges = Array.from({ length: 25001 }, (_, i) => ({ ...node, id: String(i) }));
  canvas.nodes = [{ ...node, id: "start" }, ...bridges, { ...node, id: "end" }];
  canvas.edges = bridges.flatMap(({ id }) => [
    { id: "a" + id, sourceId: "start", targetId: id, type: "parent-child" as const },
    { id: "b" + id, sourceId: "end", targetId: id, type: "parent-child" as const },
  ]);
  const ids = new Set<string>();
  let count = 0;
  for (const batch of connectionBatches(canvas, "start", "end")) {
    count += batch.length;
    for (const route of batch) ids.add(route.path[0]!.id);
  }
  expect(count).toBe(bridges.length);
  expect(ids.size).toBe(count);
});

it("keeps shorter results visible and identifies a paused search in both languages", () => {
  const { canvas } = seedBaseFamily();
  const [source, target] = canvas.nodes;
  const branches = Array.from({ length: 2200 }, (_, i) => ({ ...source!, id: String(i) }));
  canvas.nodes = [source!, target!, ...branches];
  canvas.edges = [target!, ...branches].map(({ id }) => ({
    id,
    sourceId: source!.id,
    targetId: id,
    type: "parent-child" as const,
  }));
  render(
    <ConnectionExplorer
      canvas={canvas}
      source={source!}
      target={target!}
      autoLabels={new Map()}
      arabic
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByTestId("connection-path")).toBeTruthy();
  expect(screen.getByRole("status")).toHaveTextContent("Search paused");
  expect(screen.getByRole("status")).toHaveTextContent("البحث");
  for (let i = 0; i < 6 && screen.queryByRole("button", { name: /Continue searching/ }); i++)
    fireEvent.click(screen.getByRole("button", { name: /Continue searching/ }));
  expect(screen.getByRole("status")).toHaveTextContent("1 recorded route");
});

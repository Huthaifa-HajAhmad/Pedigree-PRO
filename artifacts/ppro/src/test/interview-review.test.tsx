import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  BranchLegend,
  InterviewBranchOverlay,
} from "@/features/pedigree-editor/interview-studio/InterviewBranchOverlay";
import { InterviewReview } from "@/features/pedigree-editor/interview-studio/InterviewReview";
import { QuestionTranslation } from "@/features/pedigree-editor/interview-studio/QuestionTranslation";
import { RelationsTab } from "@/features/pedigree-editor/interview-studio/RelationsTab";
import { reviewInterview } from "@/features/pedigree-editor/interview-studio/interview-review";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";
import { prepareSvgForExport } from "@/lib/exporters/svgCapture";

function family() {
  const { canvas } = seedBaseFamily();
  const mother = canvas.nodes.find((n) => n.id === "mother")!;
  const child = canvas.nodes.find((n) => n.proband)!;
  Object.assign(mother, { isPlaceholder: false, age: "20" });
  child.age = "25";
  return { canvas, mother, child };
}
it("identifies both people without modifying the interview", () => {
  const { canvas } = family();
  const before = JSON.stringify(canvas);
  expect(reviewInterview(canvas).conflicts).toContainEqual(
    expect.objectContaining({ kind: "parentAge", id: "mother", other: "proband" }),
  );
  expect(JSON.stringify(canvas)).toBe(before);
});
it.each(["~20", "20s", "d. 19", "unknown", "25"])("avoids overclaiming for %s", (age) => {
  const { canvas, mother } = family();
  mother.age = age;
  expect(reviewInterview(canvas).conflicts.some((c) => c.kind === "parentAge")).toBe(false);
});
it("skips death ages and adoption for parent age comparisons", () => {
  const { canvas, mother, child } = family();
  mother.deceased = true;
  expect(reviewInterview(canvas).conflicts).toHaveLength(0);
  mother.deceased = false;
  child.adopted = true;
  expect(reviewInterview(canvas).conflicts).toHaveLength(0);
});
it("compares onset units and avoids false precision for rounded ages", () => {
  const { child, canvas } = family();
  child.age = "2m";
  child.features = [{ id: "1", text: "Feature", onsetAge: "12w" }];
  expect(reviewInterview(canvas).conflicts).toHaveLength(0);
  child.features[0]!.onsetAge = "14w";
  expect(reviewInterview(canvas).conflicts[0]?.kind).toBe("onset");
});
it("checks earlier answers against new family links", () => {
  const { mother, canvas } = family();
  mother.age = "51";
  mother.interview = { childrenAsked: "none" };
  expect(reviewInterview(canvas).conflicts[0]?.kind).toBe("children");
  mother.interview.childrenAsked = "done";
  expect(reviewInterview(canvas).conflicts).toHaveLength(0);
});
it("treats missing parent information as optional and respects unknown answers", () => {
  const { canvas, child } = family();
  canvas.edges = canvas.edges.filter((e) => !(e.sourceId === "father" && e.targetId === child.id));
  expect(reviewInterview(canvas).followUps.some((f) => f.kind === "parent" && f.id === child.id)).toBe(true);
  child.interview = { parentsUnknown: true };
  expect(reviewInterview(canvas).followUps.some((f) => f.kind === "parent" && f.id === child.id)).toBe(false);
});
it("groups disconnected people by branch and skips explicitly unknown answers", () => {
  const { canvas, child } = family();
  child.interview = { ageUnknown: true, statusAsked: true, statusUnknown: true };
  child.age = "";
  canvas.edges = canvas.edges.filter((e) => e.targetId !== "mother");
  const result = reviewInterview(canvas);
  expect(result.followUps.filter((f) => f.kind === "detached")).toHaveLength(1);
  expect(result.questions.filter((q) => q.nodeId === child.id).map((q) => q.kind)).not.toContain("age");
});

it("checks adjacent whole years and ignores unknown or conflicting death ages", () => {
  const { canvas, mother } = family();
  mother.age = "24";
  expect(reviewInterview(canvas).conflicts.map((c) => c.kind)).toEqual(["parentAge"]);
  mother.age = "  d. 24";
  expect(reviewInterview(canvas).conflicts.map((c) => c.kind)).toEqual(["death"]);
  mother.age = "24";
  mother.interview = { ageUnknown: true };
  expect(reviewInterview(canvas).conflicts).toHaveLength(0);
});
it("recognizes a sibling sharing just one recorded parent", () => {
  const { canvas, child } = family();
  child.interview = { sibsAsked: "none" };
  canvas.nodes.push({ ...child, id: "sibling", proband: false, interview: {} });
  canvas.edges.push({ type: "parent-child", sourceId: "father", targetId: "sibling", id: "half" });
  expect(reviewInterview(canvas).conflicts.filter((c) => c.kind === "siblings")).toHaveLength(1);
});

it("combines open questions and branch checks without hiding either reason", () => {
  const { canvas, child, mother } = family();
  canvas.edges = canvas.edges.filter((e) => !(e.sourceId === "father" && e.targetId === child.id));
  const { marks } = reviewInterview(canvas);
  expect(marks.get(child.id)?.branch).toBe(true);
  expect(marks.get(child.id)?.questions).toContain("sibship");
  expect(marks.get(mother.id)?.questions).toEqual(["status", "sibship"]);
  mother.interview = { statusAsked: true, statusUnknown: true, sibsAsked: "done" };
  child.interview = { parentsUnknown: true };
  const updated = reviewInterview(canvas).marks;
  expect(updated.has(mother.id)).toBe(false);
  expect(updated.get(child.id)?.branch).toBe(false);
});

it("keeps the review visible in the editor and out of the exported pedigree", () => {
  const { canvas } = family();
  const { container } = render(
    <svg>
      <g id="family" />
      <InterviewBranchOverlay
        review={reviewInterview(canvas)}
        offsets={new Map()}
        labels={new Map()}
        onEdit={() => {}}
      />
    </svg>,
  );
  const svg = container.querySelector("svg")!;
  const { clone } = prepareSvgForExport(svg, canvas.nodes);
  expect(svg.querySelector('[data-testid="branch-highlights"]')).toBeTruthy();
  expect(clone.querySelector('[data-testid="branch-highlights"]')).toBeNull();
  expect(clone.querySelector("#family")).toBeTruthy();
});

it("highlights conflicts on canvas, allows marking parents unknown in review, and preserves Arabic details", () => {
  const { canvas, child } = family();
  canvas.edges = canvas.edges.filter((e) => !(e.sourceId === "father" && e.targetId === child.id));
  child.features = [{ id: "f1", text: "Seizure", onsetAge: "40" }];
  const review = reviewInterview(canvas);

  const onUpdateNode = vi.fn();
  const { container } = render(
    <div>
      <svg>
        <InterviewBranchOverlay review={review} offsets={new Map()} labels={new Map()} zoom={1.5} onEdit={vi.fn()} />
      </svg>
      <BranchLegend map={{ review, visible: true, toggle: vi.fn() }} arabic />
      <InterviewReview
        review={review}
        canvas={canvas}
        arabic
        autoLabels={new Map()}
        onModeChange={vi.fn()}
        onSelectNode={vi.fn()}
        onUpdateNode={onUpdateNode}
        onResetSkipped={vi.fn()}
      />
    </div>,
  );

  // Conflict appears in legend & SVG highlights (and still strips cleanly on export)
  expect(screen.getByTestId("toggle-branch-map").textContent).toContain("conflicts");
  expect(screen.getByTestId("review-mark-mother").getAttribute("aria-label")).toContain("Conflict to check");
  const { clone } = prepareSvgForExport(container.querySelector("svg")!, canvas.nodes);
  expect(clone.querySelector('[data-testid="branch-highlights"]')).toBeNull();

  // Arabic onset explanation retains detail
  expect(screen.getByTestId("review-onset").textContent).toContain(
    "عمر ظهور الصفة أكبر من العمر المسجّل. راجع Seizure · 40",
  );

  // Parent follow-up exposes "Mark parents unknown" control
  fireEvent.click(screen.getByTestId("review-mark-parents-unknown-" + child.id));
  expect(onUpdateNode).toHaveBeenCalledTimes(1);
  const patched = (onUpdateNode.mock.calls[0]![1] as (n: typeof child) => typeof child)(child);
  expect(patched.interview?.parentsUnknown).toBe(true);
});

it("formats definite Arabic grandparent and detached roles and avoids undefined labels in RelationsTab", () => {
  const { canvas } = seedBaseFamily();
  const detached = { ...canvas.nodes[0]!, id: "solo", label: "", proband: false };
  canvas.nodes.push(detached);

  const { rerender } = render(
    <QuestionTranslation
      canvas={canvas}
      question={{
        id: "status:mgm",
        nodeId: "mgm",
        degree: 2,
        kind: "status",
        title: "Maternal GM",
        prompt: "Is Maternal GM affected?",
        answered: false,
      }}
    />,
  );
  expect(screen.getByTestId("question-ar").textContent).toContain("الجدة من جهة الأم");

  rerender(
    <QuestionTranslation
      canvas={canvas}
      question={{
        id: "age:solo",
        nodeId: "solo",
        degree: 3,
        kind: "age",
        title: "Relative",
        prompt: "How old?",
        answered: false,
      }}
    />,
  );
  expect(screen.getByTestId("question-ar").textContent).toContain("قريب —");

  // RelationsTab never leaks "undefined" into aria-label when autoLabels is missing an entry
  const unnamedMother = canvas.nodes.find((n) => n.id === "mother")!;
  unnamedMother.label = "";
  render(
    <RelationsTab
      canvas={canvas}
      selectedNode={canvas.nodes.find((n) => n.proband)!}
      autoLabels={new Map()}
      onSelectNode={vi.fn()}
      arabic={false}
      toggle={vi.fn()}
    />,
  );
  const pathsBtn = screen.getByTestId("paths-mother");
  expect(pathsBtn.getAttribute("aria-label")).toBe("Paths to Unnamed");
});

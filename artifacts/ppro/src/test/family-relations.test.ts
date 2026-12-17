import { it, expect } from "vitest";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { familyRelations } from "@/features/pedigree-editor/interview-studio/family-relations";
import { seedBaseFamily } from "@/features/pedigree-editor/utils/base-family";

it("distinguishes cousins by both branches even when their names match", () => {
  const { canvas, probandId } = seedBaseFamily();
  const add = (id: string, type: PedigreeNode["type"], parents: string[]) => {
    canvas.nodes.push({ ...canvas.nodes[0]!, id, type, label: "A", proband: false });
    for (const sourceId of parents)
      canvas.edges.push({ id: sourceId + id, sourceId, targetId: id, type: "parent-child" });
  };
  add("uncle", "male", ["mgf", "mgm"]);
  add("aunt", "female", ["pgf", "pgm"]);
  add("c1", "female", ["uncle"]);
  add("c2", "male", ["aunt"]);
  add("other", "female", []);
  add("half", "male", ["other", "father"]);
  const rows = familyRelations(canvas, probandId);
  expect(rows.get("uncle")?.ar).toBe("خال");
  expect(rows.get("c1")).toMatchObject({ ar: "بنت الخال", en: "First cousin" });
  expect(rows.get("c2")?.ar).toBe("ابن العمة");
  expect(rows.get("half")?.en).toBe("Half-brother");
  expect(familyRelations(canvas, "aunt").get("father")?.ar).toBe("أخ");
});
it("never invents a missing path or a side for an unknown parent", () => {
  const { canvas, probandId } = seedBaseFamily();
  canvas.edges = canvas.edges.filter((e) => e.sourceId !== "father" && e.targetId !== "father");
  canvas.nodes.find((n) => n.id === "mother")!.type = "unknown";
  const rows = familyRelations(canvas, probandId);
  expect(rows.get("father")).toBeUndefined();
  expect(rows.get("mgm")?.en).toBe("Grandmother");
});

it("shows both the partner and the family connection in a loop", () => {
  const { canvas, probandId } = seedBaseFamily();
  canvas.nodes.push(
    { ...canvas.nodes[0]!, id: "aunt", type: "female", proband: false },
    { ...canvas.nodes[0]!, id: "cousin", type: "female", proband: false },
  );
  canvas.edges.push(
    { id: "a", sourceId: "mgm", targetId: "aunt", type: "parent-child" },
    { id: "b", sourceId: "aunt", targetId: "cousin", type: "parent-child" },
    { id: "c", sourceId: probandId, targetId: "cousin", type: "consanguinity" },
  );
  expect(familyRelations(canvas, probandId).get("cousin")).toMatchObject({ ar: "بنت الخالة", also: { en: "Partner" } });
});

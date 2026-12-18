import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";

const person = (id: string, type: PedigreeNode["type"], x: number, gen: number): PedigreeNode => ({
  id,
  type,
  x,
  y: GEN_GRID * (gen + 1),
  affected: false,
  carrier: false,
  deceased: false,
  proband: id === "III1",
  label: "",
  age: "",
  isPlaceholder: false,
});
const couple = (a: string, b: string): PedigreeEdge => ({
  id: `c_${a}_${b}`,
  type: "couple",
  sourceId: a,
  targetId: b,
});
const kids = (father: string, mother: string, ...children: string[]): PedigreeEdge[] =>
  children.flatMap((k) => [
    { id: `pc_${father}_${k}`, type: "parent-child" as const, sourceId: father, targetId: k },
    { id: `pc_${mother}_${k}`, type: "parent-child" as const, sourceId: mother, targetId: k },
  ]);

/** The "Family B" pedigree from the report: III:4 and III:5 are paternal first cousins. */
export function familyB(): CanvasData {
  const G = NODE_GAP;
  const nodes = [
    person("I1", "male", 1 * G, 0),
    person("I2", "female", 2 * G, 0),
    person("I3", "male", 7 * G, 0),
    person("I4", "female", 8 * G, 0),
    person("II1", "female", 0, 1),
    person("II2", "female", 1 * G, 1),
    person("II3", "male", 2 * G, 1),
    person("II4", "female", 5 * G, 1),
    person("II5", "male", 6 * G, 1),
    person("II6", "female", 7 * G, 1),
    person("II7", "male", 8 * G, 1),
    person("II8", "female", 9 * G, 1),
    person("III1", "unknown", 3 * G, 2),
    person("III2", "female", 4 * G, 2),
    person("III3", "female", 5 * G, 2),
    person("III4", "male", 6.5 * G, 2),
    person("III5", "female", 8.5 * G, 2),
  ];
  const edges = [
    couple("I1", "I2"),
    ...kids("I1", "I2", "II1", "II2", "II3"),
    couple("I3", "I4"),
    ...kids("I3", "I4", "II4", "II5", "II7"),
    couple("II3", "II4"),
    ...kids("II3", "II4", "III1", "III2", "III3"),
    couple("II5", "II6"),
    ...kids("II5", "II6", "III4"),
    couple("II7", "II8"),
    ...kids("II7", "II8", "III5"),
  ];
  return { nodes, edges, annotations: [] } as unknown as CanvasData;
}

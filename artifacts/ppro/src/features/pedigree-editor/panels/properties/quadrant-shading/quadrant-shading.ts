export type QuadrantId = "q1" | "q2" | "q3" | "q4";

export interface Quadrant {
  id: QuadrantId;
  label: string;
  colorField: "colorQ1" | "colorQ2" | "colorQ3" | "colorQ4";
}

export const QUADRANTS: Record<QuadrantId, Quadrant> = {
  q1: { id: "q1", label: "Q1 (Top-Right)", colorField: "colorQ1" },
  q2: { id: "q2", label: "Q2 (Top-Left)", colorField: "colorQ2" },
  q3: { id: "q3", label: "Q3 (Bottom-Left)", colorField: "colorQ3" },
  q4: { id: "q4", label: "Q4 (Bottom-Right)", colorField: "colorQ4" },
};

const QUADRANT_IDS: QuadrantId[] = ["q1", "q2", "q3", "q4"];

export interface ShadingUpdate {
  shading: string | undefined;
  affected: boolean;
}

/**
 * The shading to store after one quadrant is ticked or unticked.
 * No quadrants gives no shading. All four give "solid". Otherwise the shaded quadrant ids are joined with commas.
 */
export function shadingAfterToggle(
  current: Record<QuadrantId, boolean>,
  quad: QuadrantId,
  checked: boolean,
): ShadingUpdate {
  const flags = { ...current, [quad]: checked };
  const active = QUADRANT_IDS.filter((id) => flags[id]);
  if (active.length === 0) return { shading: undefined, affected: false };
  if (active.length === 4) return { shading: "solid", affected: true };
  return { shading: active.join(","), affected: true };
}

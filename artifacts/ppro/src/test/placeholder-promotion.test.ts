import { describe, it, expect } from "vitest";
import {
  seedBaseFamily,
  promoteNodeAndPathToProband,
  panViewBoxToNode,
} from "@/features/pedigree-editor/utils/base-family";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

describe("Base family seeding & placeholder promotion (Task 4.2)", () => {
  it("seeds a 7-node base family with confirmed proband and 6 placeholder parents/grandparents", () => {
    const { canvas, probandId } = seedBaseFamily();

    expect(probandId).toBe("proband");
    expect(canvas.nodes).toHaveLength(7);

    const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
    expect(byId.get("proband")?.proband).toBe(true);
    expect(byId.get("proband")?.isPlaceholder).toBe(false);

    for (const id of ["mother", "father", "mgm", "mgf", "pgm", "pgf"]) {
      const node = byId.get(id);
      expect(node).toBeDefined();
      expect(node?.isPlaceholder).toBe(true);
    }

    // All 6 parents/grandparents are effective placeholders above the single confirmed proband
    const effectivePlaceholders = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
    expect(effectivePlaceholders).toEqual(new Set(["mother", "father", "mgm", "mgf", "pgm", "pgf"]));

    // Coordinates are finite and laid out cleanly without overlapping
    for (const node of canvas.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
    }
  });

  it("promotes a placeholder and every placeholder on its path to proband, keeping other branches as placeholders", () => {
    const { canvas } = seedBaseFamily();

    const promoted = promoteNodeAndPathToProband(canvas, "mgm");
    const byId = new Map(promoted.nodes.map((n) => [n.id, n]));

    expect(byId.get("mgm")?.isPlaceholder).toBe(false);
    expect(byId.get("mother")?.isPlaceholder).toBe(false);
    expect(byId.get("proband")?.isPlaceholder).toBe(false);

    // Other grandparents and father remain placeholders
    expect(byId.get("mgf")?.isPlaceholder).toBe(true);
    expect(byId.get("father")?.isPlaceholder).toBe(true);
    expect(byId.get("pgm")?.isPlaceholder).toBe(true);
    expect(byId.get("pgf")?.isPlaceholder).toBe(true);

    // Consistency with getEffectivePlaceholderIds: no placeholder lies below a confirmed/joining ancestor
    const effectiveAfter = getEffectivePlaceholderIds(promoted.nodes, promoted.edges);
    const flaggedAfter = new Set(promoted.nodes.filter((n) => n.isPlaceholder).map((n) => n.id));
    expect(effectiveAfter).toEqual(flaggedAfter);
  });

  it("promotes ancestor-to-descendant path even when proband flag is missing", () => {
    const { canvas: base } = seedBaseFamily();
    const withoutProbandFlag = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === "proband" ? { ...n, proband: false } : n)),
    };

    const promoted = promoteNodeAndPathToProband(withoutProbandFlag, "mgf");
    const byId = new Map(promoted.nodes.map((n) => [n.id, n]));

    expect(byId.get("mgf")?.isPlaceholder).toBe(false);
    expect(byId.get("mother")?.isPlaceholder).toBe(false);
    expect(byId.get("father")?.isPlaceholder).toBe(true);
    expect(byId.get("mgm")?.isPlaceholder).toBe(true);

    const effective = getEffectivePlaceholderIds(promoted.nodes, promoted.edges);
    const flagged = new Set(promoted.nodes.filter((n) => n.isPlaceholder).map((n) => n.id));
    expect(flagged).toEqual(effective);
  });

  it("pans viewBox only when target node falls outside current viewport bounds", () => {
    const inside = panViewBoxToNode({ x: 0, y: 0, zoom: 1 }, { x: 400, y: 300 }, 1400, 900);
    expect(inside).toBeNull();

    const outside = panViewBoxToNode({ x: 0, y: 0, zoom: 1 }, { x: 2000, y: 1200 }, 1400, 900);
    expect(outside).toEqual({
      x: 2000 - 700,
      y: 1200 - 450,
      zoom: 1,
    });
  });
});

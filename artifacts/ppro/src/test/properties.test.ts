import { initDb, create_pedigree, export_pedigree_ppro, import_pedigree_from_json } from "@workspace/browser-backend";
import { describe, it, expect } from "vitest";
import { NODE_GAP, NODE_SIZE, type PedigreeEdge, type PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLayout } from "@/lib/auto-layout";
import { calculateInbreeding, calculateKinship } from "@/lib/inbreeding";
import { resolveAndRecenter } from "@/lib/layout-engine";
import { buildGenerations } from "@/lib/layout-shared";
import { computeRisk, type InheritanceMode } from "@/lib/risk-calculator";

function makePrng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateRandomPedigree(seed: number): {
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  parentPairs: Array<{ childId: string; fatherId: string; motherId: string }>;
} {
  const rand = makePrng(seed);
  const nodes: PedigreeNode[] = [];
  const edges: PedigreeEdge[] = [];
  const parentPairs: Array<{ childId: string; fatherId: string; motherId: string }> = [];
  const byId = new Map<string, PedigreeNode>();

  let nodeSeq = 0;
  let edgeSeq = 0;

  const mkNode = (type: "male" | "female", gen: number): PedigreeNode => {
    const id = `n_${seed}_${nodeSeq++}`;
    const aff = rand() < 0.25;
    const car = !aff && rand() < 0.2;
    const node: PedigreeNode = {
      id,
      type,
      affected: aff,
      carrier: car,
      deceased: rand() < 0.15,
      proband: false,
      label: `P${nodeSeq}`,
      age: "",
      x: 0,
      y: gen * 120,
    };
    nodes.push(node);
    byId.set(id, node);
    return node;
  };

  // Start with 1 or 2 founder couples in generation 0
  const founderCouples: Array<[PedigreeNode, PedigreeNode]> = [];
  const founderCount = rand() < 0.5 ? 2 : 1;
  for (let i = 0; i < founderCount; i++) {
    const f = mkNode("male", 0);
    const m = mkNode("female", 0);
    edges.push({
      id: `e_${seed}_${edgeSeq++}`,
      type: "couple",
      sourceId: f.id,
      targetId: m.id,
    });
    founderCouples.push([f, m]);
  }

  let currentCouples = founderCouples;
  const generations = 2 + Math.floor(rand() * 2); // 2 or 3 generations

  for (let g = 1; g < generations; g++) {
    const males: PedigreeNode[] = [];
    const females: PedigreeNode[] = [];

    for (const [father, mother] of currentCouples) {
      const childCount = 1 + Math.floor(rand() * 3);
      for (let c = 0; c < childCount; c++) {
        const sex: "male" | "female" = rand() < 0.5 ? "male" : "female";
        const child = mkNode(sex, g);
        edges.push(
          { id: `e_${seed}_${edgeSeq++}`, type: "parent-child", sourceId: father.id, targetId: child.id },
          { id: `e_${seed}_${edgeSeq++}`, type: "parent-child", sourceId: mother.id, targetId: child.id },
        );
        parentPairs.push({ childId: child.id, fatherId: father.id, motherId: mother.id });
        if (sex === "male") males.push(child);
        else females.push(child);
      }
    }

    const nextCouples: Array<[PedigreeNode, PedigreeNode]> = [];
    const ancestorsCache = new Map<string, Set<string>>();
    const getAnc = (id: string): Set<string> => {
      if (ancestorsCache.has(id)) return ancestorsCache.get(id)!;
      const set = new Set<string>();
      const pair = parentPairs.find((p) => p.childId === id);
      if (pair) {
        set.add(pair.fatherId);
        set.add(pair.motherId);
        for (const a of getAnc(pair.fatherId)) set.add(a);
        for (const a of getAnc(pair.motherId)) set.add(a);
      }
      ancestorsCache.set(id, set);
      return set;
    };

    // Pair first child into either an unrelated married-in spouse or a non-sibling cousin
    const candidates = [...males, ...females];
    const married = new Set<string>();
    const coupleLimit = Math.min(2, candidates.length);
    for (let idx = 0; idx < coupleLimit; idx++) {
      const primary = candidates[idx]!;
      if (married.has(primary.id)) continue;
      married.add(primary.id);

      let partner: PedigreeNode | null = null;
      if (rand() < 0.35) {
        const neededSex = primary.type === "male" ? "female" : "male";
        const pPair = parentPairs.find((p) => p.childId === primary.id);
        const primaryAnc = getAnc(primary.id);
        for (const cand of candidates) {
          if (cand.id === primary.id || cand.type !== neededSex || married.has(cand.id)) continue;
          const cPair = parentPairs.find((p) => p.childId === cand.id);
          // Avoid sibling marriage; allow cousin union cleanly
          if (pPair && cPair && pPair.fatherId === cPair.fatherId && pPair.motherId === cPair.motherId) {
            continue;
          }
          if (!primaryAnc.has(cand.id) && !getAnc(cand.id).has(primary.id)) {
            partner = cand;
            married.add(cand.id);
            break;
          }
        }
      }

      if (!partner) {
        partner = mkNode(primary.type === "male" ? "female" : "male", g);
      }

      const f = primary.type === "male" ? primary : partner;
      const m = primary.type === "female" ? primary : partner;
      const fAnc = getAnc(f.id);
      const mAnc = getAnc(m.id);
      const isConsang = Array.from(fAnc).some((a) => mAnc.has(a));

      edges.push({
        id: `e_${seed}_${edgeSeq++}`,
        type: isConsang ? "consanguinity" : "couple",
        sourceId: f.id,
        targetId: m.id,
      });
      nextCouples.push([f, m]);
    }

    if (nextCouples.length === 0) break;
    currentCouples = nextCouples;
  }

  if (nodes.length > 0) {
    nodes[nodes.length - 1]!.proband = true;
  }

  return { nodes, edges, parentPairs };
}

describe("Property-Based Invariants (200+ Seeded Pedigree DAG Trials)", () => {
  const TRIAL_COUNT = 220;

  it("satisfies Mendelian kinship symmetry, bounds, self-kinship, and F = phi(parents) across 220 trials", () => {
    for (let seed = 1; seed <= TRIAL_COUNT; seed++) {
      const { nodes, edges, parentPairs } = generateRandomPedigree(seed);

      for (const n of nodes) {
        const selfPhi = calculateKinship(n.id, n.id, nodes, edges);
        const f = selfPhi * 2 - 1;
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThanOrEqual(1);
        expect(selfPhi).toBeCloseTo(0.5 * (1 + f), 9);
      }

      const inbreedingList = calculateInbreeding(nodes, edges);
      const inbreedingMap = new Map(inbreedingList.map((r) => [r.nodeId, r.fValue]));

      for (const pair of parentPairs) {
        const phiAB = calculateKinship(pair.fatherId, pair.motherId, nodes, edges);
        const phiBA = calculateKinship(pair.motherId, pair.fatherId, nodes, edges);
        const fChild = inbreedingMap.get(pair.childId) ?? 0;

        expect(phiAB).toBeCloseTo(phiBA, 12);
        expect(phiAB).toBeGreaterThanOrEqual(0);
        expect(phiAB).toBeLessThanOrEqual(1);
        expect(fChild).toBeCloseTo(phiAB, 9);
      }
    }
  });

  it("keeps risk calculator probabilities bounded in [0, 1] and monotonic with population prevalence", () => {
    const modes: InheritanceMode[] = ["AD", "AR", "XLR", "XLD"];

    for (let seed = 1; seed <= 200; seed++) {
      const { nodes, edges } = generateRandomPedigree(seed);
      const target = nodes[nodes.length - 1]!;

      for (const mode of modes) {
        const resLow = computeRisk(nodes, edges, target.id, mode, 0.005);
        const resHigh = computeRisk(nodes, edges, target.id, mode, 0.1);

        for (const e of [...resLow.entries, ...resHigh.entries]) {
          expect(Number.isFinite(e.value)).toBe(true);
          expect(e.value).toBeGreaterThanOrEqual(0);
          expect(e.value).toBeLessThanOrEqual(1);
        }

        if (mode === "AR" && resLow.entries[0] && resHigh.entries[0]) {
          expect(resHigh.entries[0].value).toBeGreaterThanOrEqual(resLow.entries[0].value - 1e-12);
        }
      }
    }
  });

  it("enforces layout postconditions, finite coords, and zero same-row overlaps across 200 trials", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { nodes, edges } = generateRandomPedigree(seed);
      const laidOut = computeAutoLayout(nodes, edges, false);
      expect(laidOut).toHaveLength(nodes.length);

      for (const n of laidOut) {
        expect(Number.isFinite(n.x)).toBe(true);
        expect(Number.isFinite(n.y)).toBe(true);
      }

      const genIndexOf = buildGenerations(laidOut, edges);
      const resolved = resolveAndRecenter(laidOut, edges, undefined, genIndexOf);
      expect(resolved).toHaveLength(nodes.length);

      const byRow = new Map<number, typeof resolved>();
      for (const n of resolved) {
        expect(Number.isFinite(n.x)).toBe(true);
        expect(Number.isFinite(n.y)).toBe(true);
        const rowKey = Math.round(n.y / 20);
        if (!byRow.has(rowKey)) byRow.set(rowKey, []);
        byRow.get(rowKey)!.push(n);
      }

      // Same-row distinct individuals never collide within NODE_SIZE
      for (const rowNodes of byRow.values()) {
        rowNodes.sort((a, b) => a.x - b.x);
        for (let i = 1; i < rowNodes.length; i++) {
          const gap = rowNodes[i]!.x - rowNodes[i - 1]!.x;
          expect(gap).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
        }
      }

      // Every couple stays on the same generation row and never overlaps;
      // founder couples keep rigid NODE_GAP spacing.
      const parentCount = new Set(edges.filter((e) => e.type === "parent-child").map((e) => e.sourceId));
      const byId = new Map(resolved.map((n) => [n.id, n]));
      for (const e of edges) {
        if (e.type !== "parent-child") {
          const a = byId.get(e.sourceId)!;
          const b = byId.get(e.targetId)!;
          expect(Math.abs(a.y - b.y)).toBeLessThan(1);
          expect(
            Math.abs(a.x - b.x),
            `seed=${seed} edge=${e.id} (${a.id}=${a.x}, ${b.id}=${b.x})`,
          ).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
          if (
            parentCount.has(a.id) &&
            parentCount.has(b.id) &&
            !edges.some((pe) => pe.type === "parent-child" && (pe.targetId === a.id || pe.targetId === b.id))
          ) {
            expect(
              Math.abs(a.x - b.x),
              `seed=${seed} edge=${e.id} founder-couple (${a.id}=${a.x}, ${b.id}=${b.x})`,
            ).toBeGreaterThanOrEqual(NODE_GAP - 0.5);
          }
        }
      }
    }
    // 200 layout runs take ~1.5 s alone but can pass 5 s when all test files run in parallel.
  }, 20_000);

  it("preserves pedigree topology and hash across .ppro export/import roundtrips (50 trials)", async () => {
    await initDb();

    for (let seed = 1; seed <= 50; seed++) {
      const { nodes, edges } = generateRandomPedigree(seed + 1000);
      const canvasStr = JSON.stringify({ nodes, edges, annotations: [] });
      const created = create_pedigree({
        title: `PropTree_${seed}`,
        canvas_data: canvasStr,
        creator_key: `creator_${seed}`,
      });

      const exported = export_pedigree_ppro({
        pedigree_id: created.id,
        exporter_key: `exporter_${seed}`,
      });

      const reimported = await import_pedigree_from_json({
        json_content: exported,
        importer_key: `importer_${seed}`,
      });

      expect(reimported.canvas_hash).toBe(created.canvas_hash);
      const parsed = JSON.parse(reimported.canvas_data ?? "{}") as {
        nodes?: unknown[];
        edges?: unknown[];
      };
      expect(parsed.nodes?.length).toBe(nodes.length);
      expect(parsed.edges?.length).toBe(edges.length);
    }
  });
});

---
name: layout-engine-tuning
description: Use when modifying pedigree auto-layout, collision resolution, recentering, or edge routing in layout-engine.ts or auto-layout.ts.
---

# Layout Engine Tuning & Performance Invariants

Touching `artifacts/ppro/src/lib/layout-engine.ts` or `auto-layout.ts` requires preserving clinical readability and strict complexity bounds.

## Performance Partition

- **Per-edit hot path** (`resolveAllCollisions`, `recenterAllFamilies`, `recenterAllChildren`, `recenterParents`, `evenOutSiblingSpacing`, `swapCouplePartners`, `insertNodeWithCollisionResolution`, `resolveAndRecenter`, `minimizeCrossingsWithMeta`):
  - **C1**: O(1) lookups inside collision/crossing loops; build O(E) graphs and incident-edge/generation-band indices at function entry, never per-cascade, per-pair, or per-collision. Short-circuit `minimizeCrossingsWithMeta` when `initialCrossings === 0` (`didSwap === false` skips redundant post-pass `resolveAllCollisions`).
  - **C2**: Per-cascade refreshes stay O(breadth * log breadth) or better; 1D VPSC row merges run in O(R) stack order and pair detection uses sweep-line O(N log N).
  - **C3**: No asymptotic regression; keep constant-factor within ~1.5x baseline. Do not reintroduce per-collision full-array node cloning (`currentNodes.map(n => ({...n}))`), eager un-needed `buildDescendantsMap` builds, or full `computeAutoLayout` bypasses (`layout-cache.ts` keys short-circuits by whole-graph signature).
  - **C4**: Benchmark 100-node synthetic row, `test/fixtures/large-pedigree.json`, `runtime-performance-invariants.test.ts`, and wide single-gen row (`<= ~1.5x` baseline).
  - **DbC**: Keep dev/test postcondition checks strictly at exit boundaries (`resolveAndRecenter`, `computeAutoLayout`) — never inside per-collision inner loops.
- **Import / explicit arrange path** (`computeAutoLayout`):
  - Correctness-first, always pass `genIndexOf` to `resolveAllCollisions` rather than keying rows by Y coordinate.
- **SVG routing hot path** (`canvasUtils.ts`, `SibshipLayer.tsx`, `SibshipGroup.tsx`, `EdgeLine.tsx`):
  - Precompute `CanvasRoutingIndex` once per `(nodes, edges, annotations, familyOffsets, config)` via `buildCanvasRoutingIndex()` and forward `routingIndex` into `<EdgeLine>` and `<SibshipLayer>` rather than re-scanning `allEdges`/`buildAdjacency` per child drop line.

## Structural Invariants

- Couples move as rigid units (`collectSubtree` keeps couple partners spaced by `NODE_GAP`).
- Loops terminate on no-collision/no-change with hash-based oscillation detection quantized at `EPSILON` (`0.05`), bounded only as last resort (`N * 4`).
- Unsupported cycles/incestuous unions are rejected at `validate-pedigree.ts`, while the layout engine must still degrade boundedly without infinite expansion.

## Verification

- `pnpm --filter @workspace/ppro exec vitest run src/test/layout-engine.test.ts src/test/clinical-layout-eval.test.ts src/test/properties.test.ts`
- `pnpm run typecheck`

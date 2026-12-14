---
name: layout-engine-tuning
description: Use when modifying pedigree auto-layout, collision resolution, recentering, or edge routing in layout-engine.ts or auto-layout.ts.
---

# Layout Engine Tuning & Performance Invariants

Touching `artifacts/ppro/src/lib/layout-engine.ts` or `auto-layout.ts` requires preserving clinical readability and strict complexity bounds.

## Performance Partition

- **Per-edit hot path** (`resolveAllCollisions`, `recenterAllFamilies`, `recenterAllChildren`, `recenterParents`, `evenOutSiblingSpacing`, `swapCouplePartners`, `insertNodeWithCollisionResolution`, `resolveAndRecenter`):
  - **C1**: O(1) lookups inside collision loops; build O(E) graphs at function entry, never per-cascade or per-collision.
  - **C2**: Per-cascade refreshes stay O(breadth * log breadth) or better; pair detection uses sweep-line O(N log N).
  - **C3**: No asymptotic regression; keep constant-factor within ~1.5x baseline. Do not reintroduce per-collision full-array node cloning (`currentNodes.map(n => ({...n}))`).
  - **C4**: Benchmark 100-node synthetic row, `test/fixtures/large-pedigree.json`, and wide single-gen row (`<= ~1.5x` baseline).
  - **DbC**: Keep dev/test postcondition checks strictly at exit boundaries (`resolveAndRecenter`, `computeAutoLayout`) — never inside per-collision inner loops.
- **Import / explicit arrange path** (`computeAutoLayout`):
  - Correctness-first, always pass `genIndexOf` to `resolveAllCollisions` rather than keying rows by Y coordinate.

## Structural Invariants

- Couples move as rigid units (`collectSubtree` keeps couple partners spaced by `NODE_GAP`).
- Loops terminate on no-collision/no-change with hash-based oscillation detection quantized at `EPSILON` (`0.05`), bounded only as last resort (`N * 4`).
- Unsupported cycles/incestuous unions are rejected at `validate-pedigree.ts`, while the layout engine must still degrade boundedly without infinite expansion.

## Verification

- `pnpm --filter @workspace/ppro exec vitest run src/test/layout-engine.test.ts src/test/clinical-layout-eval.test.ts src/test/properties.test.ts`
- `pnpm run typecheck`

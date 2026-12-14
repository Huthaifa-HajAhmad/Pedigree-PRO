# Family Interview Panel — Implementation Progress

**Branch:** `t3/family-interview-panel-impl`
**Resumed from:** Phases 1–2 already completed on branch (HEAD `d24c9b3`).

## Phase 3: Multi-Loop 4+ Generation Consanguineous Fixture & Layout/Inbreeding Verification

### Task 3.1: Create Multi-Loop 4+ Gen Consanguineous Fixture & Verify Inbreeding + Same-Row Layout

- **Status:** Done
- **Commit:** `bb55a79`
- **Files:**
  - `artifacts/ppro/src/test/fixtures/consanguineous-multiloop-4gen.json` (28-node, 7-generation pedigree with first-cousin, double-first-cousin, uncle–niece, stacked intermarriage, and compounded `(1 + F_A)` loops)
  - `artifacts/ppro/src/test/inbreeding.test.ts` (added analytical $F$ assertions: `0.125`, `0.0625`, `0.125`, `0.125`, and `0.06640625`)
  - `artifacts/ppro/src/test/layout-engine.test.ts` (added same-row uncle–niece alignment & zero-collision layout test)
  - `artifacts/ppro/src/test/clinical-layout-eval.test.ts` (added C4 latency check `< 1500 ms` + `validatePedigree` `errorCount === 0` with `avuncular_union` warning)
- **Phase 3 Gate Results:**
  - `corepack pnpm run typecheck:libs` + workspace `typecheck`: passed
  - `corepack pnpm run lint`: passed (0 errors, 294 warnings)
  - `corepack pnpm run format:check`: passed
  - `corepack pnpm run check:deadcode`: passed (274 modules)
  - `corepack pnpm --filter @workspace/ppro run test`: 48 files passed, 445 tests passed
- **Decisions:**
  - Constructed a 28-node, 7-generation fixture (`G0`–`G6`) so all four required loop archetypes plus explicit `(1 + F_A)` compounding (`G3_UN_CHILD` with $F = 0.125$ as common maternal/paternal grandmother of `G5_C1` and `G5_C2`, yielding $F(\text{G6\_PROBAND}) = 0.06640625$) are verified analytically without modifying layout hot-path heuristics.
- **Open Questions:** None.
- **Known Gaps:** None.

## Phase 4: Family Panel Shell, Toolbar Entry, Selection Sync, & Base-Family Seeding

### Task 4.1: Ephemeral Panel State, `PropertiesPanel` Gating, & Left-Dock Layout

- **Status:** Done
- **Commit:** `e880777`
- **Tests added:** `artifacts/ppro/src/test/family-panel-shell.test.tsx` (4 tests covering ephemeral `SET_STATE` zero-canvas-mutation, `PropertiesPanel` gating & `forcePropertiesPanel` reset on selection switch, `FamilyInterviewPanel` Listen/Sweep toggle & Advanced trigger, and placeholder selection without promotion)

### Task 4.2: Base-Family Seeding, Promotion Invariant, & Two-Way Selection Sync

- **Status:** Done
- **Commit:** `6523ce3`
- **Tests added:** `artifacts/ppro/src/test/placeholder-promotion.test.ts` (3 tests covering 7-node base family seeding, `promoteNodeAndPathToProband` consistency with `getEffectivePlaceholderIds`, and `panViewBoxToNode` viewport bounds)
- **Phase 4 Gate Results:**
  - `corepack pnpm run typecheck:libs` + workspace `typecheck`: passed
  - `corepack pnpm run lint`: passed (0 errors, 297 warnings)
  - `corepack pnpm run format:check`: passed
  - `corepack pnpm run check:deadcode`: passed (278 modules)
  - `corepack pnpm --filter @workspace/ppro run test`: 50 files passed, 452 tests passed
- **Decisions:**
  - `promoteNodeAndPathToProband` promotes `nodeId` and every node on its directed `parent-child` path to the proband while keeping other branches/unanswered co-parents as placeholders, keeping `node.isPlaceholder` identical to `getEffectivePlaceholderIds`.
  - Selection changes in `pedigreeEditorReducer` (`SET_STATE` patching `selectedIds` or `selectedAnnotationId`) automatically reset `forcePropertiesPanel` to `false` unless explicitly passed.
- **Open Questions:** None.
- **Known Gaps:** None.

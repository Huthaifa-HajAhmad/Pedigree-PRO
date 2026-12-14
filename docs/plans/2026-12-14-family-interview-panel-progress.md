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

## Phase 5: Listen Phase (Outline Grouping, Tap-First Rows, & Non-Modal Relative Creation)

### Task 5.1: Non-Modal Instant Relative Helpers (`+Sister`, `+Brother`, `+Child`, `+Partner`, `+Parents`)

- **Status:** Done
- **Commit:** `bee3c87`
- **Tests added:** `artifacts/ppro/src/test/interview-mutations.test.ts` (5 tests covering `+Sister`/`+Brother` with parent promotion, real `statusUnknown` parents for founders, `+Partner` on `unknown` sex & half-sibling multi-partners, `+Parents` / `+Child`, and `deriveFamilyBlocks`)

### Task 5.2a: Listen Outline Rows (`PersonRow`), Age Keypad Popover, & Keyboard Guard

- **Status:** Done
- **Commit:** `e39aaf5`
- **Tests added:** `artifacts/ppro/src/test/family-listen-ui.test.tsx` (3 tests covering 3× `+Sister` & `Unknown` status toggle, `AgeKeypadPopover` formatting `~45`, `d. 64`, `40s`, `ageUnknown`, and `[data-family-panel="true"]` shortcut isolation preserving `Ctrl+Z`/`Ctrl+Y`)

### Task 5.2b: Family Feature Chips Editor (`FeatureChipsEditor`) & Collapsed `More` Drawer

- **Status:** Done
- **Commit:** `bca5779`
- **Tests added:** `artifacts/ppro/src/test/family-interview-schema.test.ts` (`syncConditionSummary` unit test) & `artifacts/ppro/src/test/family-listen-ui.test.tsx` (free-text feature entry, `familyFeatureChips` 1-tap toggle across nodes, `onsetAge` keypad, and `MoreDetailsSection` expand/controls; also hardened `target instanceof Element` guard in `use-pedigree-keyboard.ts`)
- **Phase 5 Gate Results:**
  - `corepack pnpm run typecheck:libs` + workspace `typecheck`: passed
  - `corepack pnpm run lint`: passed (0 errors)
  - `corepack pnpm run format:check`: passed
  - `corepack pnpm run check:deadcode`: passed
  - `corepack pnpm --filter @workspace/ppro run test`: 52 files passed, 462 tests passed
- **Decisions:**
  - `syncConditionSummary` joins trimmed feature texts with `", "` (`undefined` when empty), preserving legacy display and legend compatibility.
  - `AgeKeypadPopover` live-updates on each tap (so `~`, `4`, `5` immediately stores `"~45"` and `†`, `6`, `4` immediately sets `deceased: true` and `age: "d. 64"`), with a `Done` button to close.
  - Extracted `deriveFamilyBlocks` into `family-blocks.ts` and re-exported from `interview-mutations.ts` so every module stays well under 300 lines.
- **Open Questions:** None.
- **Known Gaps:** None.

## Phase 6: Offline HPO Autocomplete

### Task 6.1: Bundle Local HPO Subset, Licensing Attribution, & Autocomplete Combobox

- **Status:** Skipped bundling per license rule (documented license & citation; free-text + family chips remain active)
- **Commit:** `4842a01`
- **Files:**
  - `docs/THIRD_PARTY_LICENSES.md` (exact verbatim license and citation text from official HPO release `v2026-12-09` / `https://hpo.jax.org/app/license` & `https://hpo.jax.org/app/citation`)
- **Phase 6 Gate Results:**
  - `corepack pnpm run format:check`: passed (no TypeScript/code files modified in Phase 6; Phase 5 code/test gates remain current)
- **Decisions:**
  - Inspected official pinned HPO release `v2026-12-09` (`hp.json` `dcterms:license: https://hpo.jax.org/app/license`). Its custom copyright license prohibits altering the content or logical relationships of HPO files in any way (`Condition 2c`) and requests an HPO logo & statement on online presences. Because creating a trimmed subset (`hpo-terms.json`) omits terms/relationships and bundling a non-OSI "no modifications" asset in an `Apache-2.0` repo does not clearly satisfy Apache-2.0 compatibility without product/legal sign-off, subset bundling (`hpo-terms.json`, `scripts/build-hpo-subset.mjs`, `hpo-search.ts`) was skipped while keeping free-text feature entry and reusable family chips fully functional with zero network calls.
- **Open Questions:**
  - **HPO subset bundling & license compatibility:** Should we obtain explicit permission from HPO / legal sign-off to bundle a trimmed HPO subset in an `Apache-2.0` app under the HPO license (`https://hpo.jax.org/app/license`), OR instead support importing a user-provided local `hp.json` file offline at runtime?
- **Known Gaps:**
  - Offline HPO term ID autocomplete (`hpo-terms.json` / `hpo-search.ts`) is deferred pending the HPO license decision above; free-text phenotype entry and reusable `familyFeatureChips` work without network calls.

## Phase 7: Sweep Phase (`buildSweepQueue`, Progress Bar, & Question Card)

### Task 7.1: Implement `buildSweepQueue(canvas)` & Sweep Card UI

- **Status:** Done
- **Commit:** `ab368b6`
- **Tests added:** `artifacts/ppro/src/test/sweep-queue.test.tsx` (4 tests covering 1st-degree -> 2nd-degree -> 3rd-degree ordering, Listen answer removal for Mother & `sibsAsked`, 2nd-degree nieces/nephews & 3rd-degree cousins, and SweepCard mode switching + skip/advance)
- **Phase 7 Gate Results:**
  - `corepack pnpm run typecheck:libs` + workspace `typecheck`: passed
  - `corepack pnpm run lint`: passed (0 errors)
  - `corepack pnpm run format:check`: passed
  - `corepack pnpm run check:deadcode`: passed
  - `corepack pnpm --filter @workspace/ppro run test`: 53 files passed, 466 tests passed
- **Decisions:**
  - Named test file `sweep-queue.test.tsx` (plan listed `.ts`) because it mounts `<FamilyInterviewPanel />` with JSX.
  - Ordered parents female-first (`Mother` before `Father`, `Maternal` before `Paternal`) in `buildSweepQueue` regardless of edge insertion order.
  - Treated `isPlaceholder: true` nodes as unasked in Sweep even when `interview.statusUnknown === true` (initial placeholder metadata), clearing once promoted and answered.
- **Open Questions:** None new (HPO question carried from Phase 6).
- **Known Gaps:** None.

## Phase 8: Consanguinity Tools ("How are they related?" & "Same person" Merge)

### Task 8.1: "How are they related?" Couple Branch Builder

- **Status:** Done
- **Commit:** `4453757`
- **Tests added:** `artifacts/ppro/src/test/consanguinity-builder.test.ts` (4 tests covering `"not_sure"`, `"first_cousins"` $F=0.0625$ with existing maternal grandparent reuse & conditional side/older-gen follow-up, `"double_first_cousins"` $F=0.125$ & `"second_cousins"` $F=0.015625$, and `"uncle_niece"` $F=0.125$ with `avuncular_union` warning / `0` errors)

### Task 8.2: "Same person" Atomic Node Merge

- **Status:** Done
- **Commit:** `91d9746`
- **Tests added:** `artifacts/ppro/src/test/merge-nodes.test.ts` (2 tests covering `validateNodeMerge` guards for cycles, `>2` parents, and placeholders, plus `mergeNodes` metadata/feature union, edge/annotation rewrite, and single-step `UNDO`)
- **Phase 8 Gate Results:**
  - `corepack pnpm run typecheck:libs` + workspace `typecheck`: passed
  - `corepack pnpm run lint`: passed (0 errors)
  - `corepack pnpm run format:check`: passed
  - `corepack pnpm run check:deadcode`: passed
  - `corepack pnpm --filter @workspace/ppro run test`: 55 files passed, 472 tests passed
- **Decisions:**
  - In `consanguinity-builder.ts`, `analyzeCoupleLineage` infers side (`maternal` / `paternal`) when only one parent or only one side's grandparents exist, and infers older generation in uncle–niece unions whenever partner ancestor depths differ.
  - `mergeNodes` deduplicates merged features by `hpoId` when present (otherwise normalized `text`) and promotes `"couple"` -> `"consanguinity"` if duplicate edges collapse.
- **Open Questions:** None new (HPO question carried from Phase 6).
- **Known Gaps:** None.

## Phase 9: Tablet Responsive Drawer, Full E2E Suite & Clinic Speed Verification

### Task 9.1: Tablet Drawer Layout, Touch Targets & Axe Accessibility

- **Status:** Done
- **Commit:** `5636f59`
- **Tests added:** `artifacts/ppro/src/test/a11y-components.test.tsx` (axe-core accessibility check for `FamilyInterviewPanel`), `artifacts/ppro/src/test/family-panel-shell.test.tsx` (tablet `< 1024 px` slide-over drawer backdrop & toggle pill checks)

### Task 9.2: Playwright E2E Suite, Clinic Speed Check & Atomic Add-Selection Fix

- **Status:** Done
- **Commit:** `5eed26a`
- **Tests added:** `artifacts/ppro/test/e2e/family-interview.spec.ts` (5 E2E tests covering desktop docked Listen/Sweep + keypad + feature chips + `PropertiesPanel` gating + persistence; First-cousins consanguinity branch builder + Same person merge + `Ctrl+Z` undo; tablet `768x1024` overlay drawer + `44x44` touch targets; zero-PHI console & `window.getDiagnosticsReport` audit; 20-node 3-generation tap-only speed check under 30s with overlap-free layout)
- **Bug fixed during E2E:** Replaced split `UPDATE_CANVAS` + synchronous `createdId` check in `PedigreeEditorProvider.tsx` (`interviewAddSibling`, `interviewAddChild`, `interviewAddPartner`, `interviewAddParents`) with atomic `UPDATE_CANVAS_AND_SELECT` in `context/reducer.ts` and `context/types.ts`, because React defers `dispatch` updaters until render and left `createdId` empty.

### Final Full-Repo Verification Gates

- `corepack pnpm run typecheck:libs`: passed (0 errors)
- `corepack pnpm -r --filter "./artifacts/**" --filter "./scripts" --filter "./services/**" --if-present run typecheck`: passed (`artifacts/ppro`, `scripts`, `services/relay` all 0 errors)
- `corepack pnpm run lint`: passed (`eslint . --max-warnings=330`, 0 errors, 307 warnings)
- `corepack pnpm run format:check`: passed (`prettier --check .`, all matched files clean)
- `corepack pnpm run check:deadcode`: passed (`296` TypeScript modules reachable)
- `corepack pnpm run check:tauri-commands`: passed (`10` Rust files scanned, `44` Tauri commands verified `snake_case`)
- `corepack pnpm run check:migrations`: passed (`7` SQLite migrations in sync)
- `corepack pnpm run test` (`@workspace/ppro`): `55` files passed, `475` tests passed (`0` failed)
- `VITE_E2E=1` build + `corepack pnpm --filter @workspace/ppro run test:e2e`: `11` passed (`5` new `family-interview.spec.ts` + `6` existing E2E specs; Playwright 20-node tap-only speed check completed end-to-end in `3.6s`)
- `corepack pnpm run test:native`: passed (`1` Node native-database-build subtest passed; `9` Rust `ppro-database` encryption tests passed)
- `corepack pnpm run check:rust`: passed (`cargo fmt --check`, `cargo clippy -- -D warnings`, and `9` Rust `pedigree-pro` tests passed)

### Phase 9 Decisions, Open Questions & Plan Discrepancies

- **Decisions:**
  - Gated `window.getDiagnosticsReport` in `artifacts/ppro/src/main.tsx` strictly behind `import.meta.env.DEV || import.meta.env.VITE_E2E === "1"`, matching `window.apiClient` and keeping production builds clean.
  - Added `UPDATE_CANVAS_AND_SELECT` reducer action so adding a relative in Listen mode atomically selects the newly created relative and clears `forcePropertiesPanel`.
- **Open Questions (for Product Owner):**
  - **HPO Licensing (carried from Phase 6):** Official pinned HPO release `v2026-12-09` uses a custom JAX/HPO license (`https://hpo.jax.org/app/license`) whose Condition 2c prohibits altering content or logical relationships and requests an online statement + logo. Bundling an abridged `hpo-terms.json` subset inside an Apache-2.0 app was deferred pending legal/product sign-off; free-text feature tags and shared `familyFeatureChips` work offline with zero network calls.
- **Known Gaps:** None in implemented scope; HPO curated autocomplete dropdown remains deferred per the license gate above.
- **Plan Discrepancies Noticed:**
  - `AGENTS.md` references `node scripts/native-database-build.mjs`, whereas the actual file in the repository is `scripts/build-native-database.mjs`.
  - Plan Phase 7 named the unit test `sweep-queue.test.ts`; changed to `sweep-queue.test.tsx` because it mounts React components (`FamilyInterviewPanel` / `SweepCard`).
  - As noted in the task handoff, `lib/placeholderFilter.ts` (`getEffectivePlaceholderIds`) intentionally keeps placeholders as effective real ancestors only along joining/confirmed paths rather than rejecting every ancestor above a confirmed proband flatly; Phase 4 promotion (`promoteNodeAndPathToProband`) was aligned with this path-based invariant.

## Post-Phase 9 Review Fixes

Two read-only clinical reviews of Phases 3–9 found problems that were fixed test-first:

- **Consanguinity builder:** reuses existing confirmed parents and grandparents, tries each cousin pairing and skips any that fail validation, asks "Who is the older generation?" before "Through which side?", names whose side is meant, and refuses links that would create invalid families (with a plain-English reason). Re-layout respects pinned people.
- **Same-person merge:** keeps genotypes, colours, twin links and affected level; does not turn an unknown status into unaffected; refuses merges between partners, conflicting sexes, pregnancies/miscarriages/stillbirths and born people, or that would break validation; keeps the most specific couple line.
- **Placeholders:** stored `isPlaceholder` flags follow the read-time rule in `placeholderFilter.ts`.
- **Sweep:** age is saved only on Done and counts as answered only with a digit or "unknown"; new `interview.sexUnknown` and `interview.statusAsked` fields (both in the `.ppro` schema) so the status question stays open until someone explicitly answers it; "† Deceased" does not answer the status question; no duplicate questions; "children?" stays open until Done/None/Unknown; "None (0)" hidden when relatives already exist.
- **Panel:** swipe-to-close only in the tablet drawer; Ctrl+C/V/X inside the panel no longer copy canvas people.
- **Layout engine:** `swapCouplePartners` no longer moves pinned people, while excluded unpinned couples (couple order toggle) still swap.
- **Code size:** all new files are at most 300 lines; long functions split.

Final gates on `docs/family-interview-panel` (24c1aae): typecheck passed; lint 0 errors / 290 warnings; check:deadcode, check:tauri-commands (44), check:migrations (7) passed; Vitest 520/520; VITE_E2E build + Playwright 11/11 (run on 1d0be77, later commits change only test typing); test:native passed; check:rust passed (9 tests). `format:check` passes for all tracked files; it flags only the local, git-excluded `artifacts/ppro/.impeccable/hook.cache.json`.

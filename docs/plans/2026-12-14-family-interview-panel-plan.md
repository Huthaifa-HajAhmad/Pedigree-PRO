# Family Interview Panel — Implementation Plan

This plan breaks the approved [Family Interview Panel Design](2026-12-14-family-interview-panel-design.md) into 9 sequential, shippable phases. Every phase leaves the application functional and all verification gates green. The existing toolbar wizard (`PedigreeWizardDialog.tsx`, `toolbar/groups/wizard/`, `NodeGroup.tsx` wizard button, and `wizard.test.ts`) stays intact throughout.

---

## Global Rules & Engineering Constraints

1. **Zero new IPC commands expected:** All clinical interview fields live inside signed `CanvasData` / `PedigreeNode` JSON rather than `pedigree_node_annotations`. If any new IPC command becomes necessary later, apply the **Dual-Build 3-Way Parity Rule** (`IpcContract` in `lib/api-client-react/src/ipc-contract.ts`, `@workspace/browser-backend` in `lib/browser-backend/src/index.ts`, and `tauri::generate_handler![]` in `artifacts/ppro/src-tauri/src/lib.rs`). Frontend code in `artifacts/ppro/src/` must import IPC only from `@workspace/api-client-react`.
2. **File & function limits:** Keep every new or extracted source module `<= 300` lines, every new function `<= 50` lines, and cyclomatic complexity `<= 10`. Existing large files (`PedigreeCanvasBody.tsx`, `NodeShape.tsx`, `importExportCommands.ts`) must not grow new or modified functions past these limits, but are not rewritten in this project. Split UI sections into focused modules rather than one monolithic panel component, and do not extract single-use helpers preemptively.
3. **Zero-PHI discipline:** Never emit node labels, names, ages, dates of birth, clinical notes, or HPO (Human Phenotype Ontology) terms into `console.*`, React error boundaries, `localStorage`, or `recordDiagnostic()` in `artifacts/ppro/src/lib/diagnostics.ts`.
4. **TDD default:** Write the failing test(s) first for every non-trivial behaviour, verify failure, implement the minimal code, and run the phase verification gates before moving on.
5. **Standard verification gate (`AGENTS.md`):** Every phase ends with:
   - `pnpm run typecheck`
   - `pnpm run lint`
   - `pnpm run format:check`
   - `pnpm run check:deadcode`
   - `pnpm run test` (run `pnpm --filter @workspace/browser-backend run build` first whenever `lib/browser-backend` changes)

---

## Phase 1: Data Model Foundations & Provenance Round-Trip

**Sign-offs:** `clinical-genetics-review` (provenance & `.ppro` signature preservation).

### Task 1.1: Extend `PedigreeNode`, `CanvasData`, `ExportNode`, and `parseCanvas()`

- **Goal:** Add optional structured phenotype, placeholder, and interview-tracking fields without breaking existing pedigrees or `.ppro` signatures.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/types.ts`
  - Modify `artifacts/ppro/src/features/pedigree-editor/utils/helpers.ts` (`parseCanvas`, lines 61–85)
  - Modify `artifacts/ppro/src/lib/exporters/types.ts`
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx` (`searchMatches` around lines 284–298)
  - Modify `artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx` (visual-diff comparison around lines 609–621)
- **Failing test first:** Create `artifacts/ppro/src/test/family-interview-schema.test.ts`. Assert that:
  - `parseCanvas()` preserves `features` (array of `{ id, text, hpoId?, onsetAge? }`), `isPlaceholder`, `interview` (`statusUnknown`, `ageUnknown`, `featuresUnknown`, `sibsAsked`, `childrenAsked`, `parentsUnknown`), and top-level `familyFeatureChips`.
  - `parseCanvas()` omits `features`, `isPlaceholder`, `interview`, and `familyFeatureChips` entirely on legacy JSON when absent (never attaching `key: undefined`), keeping `Object.keys` and `JSON.stringify` identical to existing behavior.
- **Implementation notes:**
  - Define `PedigreeFeature` and `NodeInterviewMeta` in `canvas/types.ts`; add `features?: PedigreeFeature[]`, `isPlaceholder?: boolean`, `interview?: NodeInterviewMeta` to `PedigreeNode`, and `familyFeatureChips?: Array<{ text: string; hpoId?: string }>` to `CanvasData`. Mirror the optional node fields on `ExportNode` in `lib/exporters/types.ts`.
  - In `helpers.ts` (`parseCanvas`, lines 61–85), attach `features`, `isPlaceholder`, `interview`, and `familyFeatureChips` only when present (never setting `key: undefined`) so legacy canvases do not gain extra properties.
  - Note: `features.ts` (`getNodeFeatures`, `syncConditionSummary`) is intentionally deferred out of Phase 1 into the first tasks that call each helper in production code (`getNodeFeatures` in Phase 2 Task 2.2a; `syncConditionSummary` in Phase 5 Task 5.2b), because `pnpm run check:deadcode` (`scripts/check-deadcode.mjs`) flags exports with no production caller.
  - Update `searchMatches` in `PedigreeEditorProvider.tsx` to match `n.features?.some(f => f.text.toLowerCase().includes(q) || f.hpoId?.toLowerCase().includes(q))` alongside `label`, `autoLabel`, `condition`, and `notes`.
  - Update the visual-diff block in `PedigreeCanvasBody.tsx` (lines 609–621) to compare `JSON.stringify(ln.features ?? []) !== JSON.stringify(pn.features ?? [])`, `Boolean(ln.isPlaceholder) !== Boolean(pn.isPlaceholder)`, and `Boolean(ln.interview?.statusUnknown) !== Boolean(pn.interview?.statusUnknown)` (not raw `!==` on `features`, which compares array references).
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/family-interview-schema.test.ts` and `pnpm run typecheck`.

### Task 1.2: Browser Sanitization Schema & Cross-Runtime `.ppro` Signing Round-Trip

- **Goal:** Ensure browser `.ppro` import accepts and preserves all new fields without stripping them or invalidating `creator_signature`, and verify Rust native import preserves raw bytes unchanged.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Modify `lib/browser-backend/src/commands/importExportCommands.ts` (`CanvasNodeSchema`, `CanvasDataSchema`, `sanitizeNode`, `sanitizeCanvasData`)
  - Modify `artifacts/ppro/src/test/ppro-signature-contract.test.ts`
  - Verify (read-only unless test added) `artifacts/ppro/src-tauri/src/import_native.rs` (`PproPedigreeData` uses `Option<Box<serde_json::value::RawValue>>`)
- **Failing test first:** Add test cases in `artifacts/ppro/src/test/ppro-signature-contract.test.ts` that:
  - Build a signed `.ppro` JSON payload directly without inserting it via `create_pedigree` (or call `delete_pedigree({ id })` after `export_pedigree_ppro`) before calling `import_pedigree_native`, so the duplicate-hash lookup (lines 562–568) cannot return an existing unstripped database row and mask sanitization bugs.
  - Cover both populated fields (`familyFeatureChips`, `features` with `hpoId` and `onsetAge`, `isPlaceholder: true`, `interview: { statusUnknown: true, sibsAsked: "none" }`) and empty-present containers (`features: []`, `familyFeatureChips: []`, `interview: {}`), asserting directly on `validatePproExport()` as well as exact preservation of `canvas_hash`, `creator_signature`, and all new fields after `import_pedigree_native`.
  - Add a matching Rust unit test in `import_native.rs` (`#[cfg(test)] mod tests`) verifying `import_pedigree_ppro` keeps raw bytes and signature intact for a payload with those fields.
- **Implementation notes:**
  - In `importExportCommands.ts`: add `PedigreeFeatureSchema` and `NodeInterviewMetaSchema`; extend `CanvasDataSchema` (line 45) with `familyFeatureChips: z.array(z.object({ text: z.string(), hpoId: z.string().optional() })).max(500).optional()`; in `sanitizeNode()` (line 288), whitelist `isPlaceholder` (boolean), `features` (bounded array of sanitized `{ id, text, hpoId?, onsetAge? }`), and `interview` (sanitized boolean/enum keys); in `sanitizeCanvasData()` (line 373), preserve `familyFeatureChips` when present.
  - Preserve empty `features: []`, `familyFeatureChips: []`, and `interview: {}` whenever those keys exist on the input object (and omit them only when absent), so `canonicalJson(rawCanvas) === canonicalJson(ped.canvas_data)` (line 531) holds and `creator_signature` is not silently cleared.
  - Rebuild `@workspace/browser-backend` before running workspace Vitest.
- **Verify:**
  - `pnpm --filter @workspace/browser-backend run build`
  - `pnpm --filter @workspace/ppro exec vitest run src/test/ppro-signature-contract.test.ts`
  - `pnpm run test:native` and `pnpm run check:rust`
  - Full Phase 1 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 2: Clinical Rule Updates, Unknown Status, Age Formatting, & Placeholder Exclusion

**Sign-offs:** **Mandatory `clinical-genetics-review` sign-off** (changes Mendelian risk inference, validation severity, PED phenotype codes, clinical report output, and legend entries).

### Task 2.1: Allow Avuncular Unions with a Clinical Warning & Preserve on Import

- **Goal:** Downgrade uncle–niece and aunt–nephew unions from `incest_union` errors to `avuncular_union` warnings using biological generation depth, while keeping sibling marriages, direct-lineage unions, and invalid parent types as errors and keeping avuncular couples intact on import.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Modify `artifacts/ppro/src/lib/validate-pedigree.ts`
  - Modify `artifacts/ppro/src/lib/import-pedigree.ts` (`toCanvasData` around line 195)
  - Modify `.claude/skills/clinical-genetics-review/SKILL.md` (line 21: update guidance so avuncular unions are documented as `avuncular_union` warnings while sibling and direct-lineage unions remain `incest_union` / `sibling_marriage` errors)
  - Modify `artifacts/ppro/src/test/validate-pedigree.test.ts` (around lines 182–208)
  - Modify `artifacts/ppro/src/test/import-pedigree.test.ts`
- **Failing test first:**
  - Update `artifacts/ppro/src/test/validate-pedigree.test.ts` (lines 182–208) so the uncle–niece test expects `type: "avuncular_union"`, `severity: "warning"`, `errorCount === 0`, and **both** the couple edge excluded from `invalidEdgeIds` and both partners excluded from `invalidNodeIds` (while `sibling_marriage`, `invalid_parent_type`, and 4-gen direct-lineage `incest_union` remain `severity: "error"`). Also add a test where an uncle–niece couple has children or where `getGenLevels` aligns them on one row, proving biological ancestor depth still classifies it as avuncular.
  - Add a test in `artifacts/ppro/src/test/import-pedigree.test.ts` importing a PED (and CSV) file containing an uncle–niece marriage and asserting that `canvasData.edges` keeps the couple edge and both partners remain in `canvasData.nodes` with a validation warning surfaced in `warnings`.
- **Implementation notes:**
  - Do **not** use `getGenLevels()` for avuncular detection because `getGenLevels()` aligns partners onto the same generation. Instead, compute biological parent-child depth from `childParentIds` (e.g., an avuncular pair has one partner at depth 1 from the shared ancestor couple and the other at depth 2, without direct lineage or shared direct parents).
  - Add `"avuncular_union"` to `IssueType` and `ISSUE_TYPE_LABELS` in `validate-pedigree.ts`.
  - When building `invalidNodeIds` and `invalidEdgeIds` in `validate-pedigree.ts` (lines 568–569), exclude `i.type === "avuncular_union"` from **both** sets so `NodeShape.tsx` (lines 70–111, fed from `PedigreeCanvasBody.tsx` line 1045) does not paint both partners red and `PedigreeCanvasBody.tsx` (line 1011) does not paint allowed consanguinity double-bars as red dashed error edges. Keep `duplicate_edge` and `same_sex_couple` in `invalidEdgeIds` so warning highlights on canvas remain intact.
  - In `import-pedigree.ts` (line 195), derive `errorEdgeIds` exclusively from `validation.issues.filter(i => i.severity === "error").flatMap(i => i.edgeIds || [])` (mirroring `errorNodeIds` at lines 212–214) so warnings never strip edges or orphan nodes during import.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/validate-pedigree.test.ts src/test/import-pedigree.test.ts src/test/clinical-layout-eval.test.ts`.

### Task 2.2a: Treat `interview.statusUnknown` as Missing Data in Risk Math, PED, & Clinical Report Data

- **Goal:** Represent unknown affection status distinctly from unaffected across Mendelian risk calculation, PED exports, and clinical report roster data, and introduce `getNodeFeatures` for clinical reporting and canvas rendering.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/features.ts` (`getNodeFeatures(node)` only; `syncConditionSummary` is added in Task 5.2b alongside its first production caller)
  - Modify `artifacts/ppro/src/lib/risk-calculator.ts` (`RCalcNode`, `computeRisk`, `getARCarrierProbability` lines 125–133, `calcAR` lines 300–391)
  - Modify `artifacts/ppro/src/lib/exporters/dataExporters.ts` (line 45)
  - Modify `artifacts/ppro/src/lib/export-formats.ts` (line 51)
  - Modify `artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts` (clinical roster data, lines 543–593)
  - Modify `artifacts/ppro/src/test/risk-calculator.test.ts`, `artifacts/ppro/src/test/ped-export.test.ts`, `artifacts/ppro/src/test/golden-exporters.test.ts`, `artifacts/ppro/src/test/family-interview-schema.test.ts`
- **Failing test first:**
  - In `family-interview-schema.test.ts`: assert `getNodeFeatures(node)` returns `node.features` when present and falls back to `[{ id: "legacy-condition", text: node.condition }]` when `node.features` is absent and `node.condition` is non-empty.
  - In `risk-calculator.test.ts`:
    - Assert that when both parents are obligate/confirmed carriers (affected sibling) and the index node has `interview: { statusUnknown: true }` (`affected: false`), `calcAR` does **not** report `2/3` `(given unaffected)` (instead reflecting missing phenotype: `0.25` affected risk and `0.5` `"Risk individual is a carrier"`).
    - Assert that in `getARCarrierProbability()` (lines 125–133), a parent with `interview: { statusUnknown: true }` and an affected sibling receives the unconditioned `0.5` prior carrier probability rather than the `2/3` `"unaffected"` value.
    - Assert that in both the `p0Prob > 0 && p1Prob > 0` branch (lines 318–341) and the single-parent-carrier branch (lines 362–391), an index node with `interview: { statusUnknown: true }` skips the `/(1 - affectedRisk)` conditioning (reporting `priorCarrier`) and omits `"(given unaffected)"` from the label.
  - In `ped-export.test.ts` & `golden-exporters.test.ts`: assert both `exportPED` functions emit `"0"` (missing) for `statusUnknown: true, affected: false` and `"1"` for confirmed unaffected, and assert `clinicalReportExporter` roster records `"Unknown"` instead of `"Normal"` for `statusUnknown` nodes and lists `features` via `getNodeFeatures`.
- **Implementation notes:**
  - In `risk-calculator.ts`: extend `RCalcNode` and `computeRisk` input type with `interview?: { statusUnknown?: boolean }`. Add helper `isStatusUnknown(n)` (`Boolean(n.interview?.statusUnknown) && !n.affected`).
  - In `getARCarrierProbability()` (lines 125–133), when an uncle/aunt is affected and `isStatusUnknown(p)` is true, return `0.5` instead of `2 / 3` and note that parent status is unknown.
  - In `calcAR`: when `isStatusUnknown(node)` is true, omit `/(1 - affectedRisk)` unaffected conditioning and omit `"(given unaffected)"` across the obligate-carrier-parents branch (`0.5` instead of `2 / 3`), the `p0Prob > 0 && p1Prob > 0` branch, and the single-parent-carrier branch (lines 362–391).
  - In `dataExporters.ts` (line 45) and `export-formats.ts` (line 51): `const phenoCode = node.affected ? "2" : node.interview?.statusUnknown ? "0" : "1";`.
  - In `clinicalReportExporter.ts`: include `n.interview?.statusUnknown` and `n.features?.length` in `clinicalNodes` (line 543); in `statusParts` (lines 587–590), emit `"Unknown"` when `n.interview?.statusUnknown && !n.affected` instead of `"Normal"`; populate the condition column from `getNodeFeatures(n).map(f => f.text).join(", ") || "-"`.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/risk-calculator.test.ts src/test/ped-export.test.ts src/test/golden-exporters.test.ts src/test/family-interview-schema.test.ts`.

### Task 2.2b: Render `?` & Multi-Line Features on Canvas, Update Label Bounds, & Add `?` Legends

- **Goal:** Render `?` for `interview.statusUnknown` and up to 3 feature lines on `NodeShape`, keep below-node layout/export bounds accurate, and show `"Unknown affected status"` (`?`) in on-canvas and exported visual legends.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx` (lines 525–736: `?` marker, multi-line `features` up to 3 lines + `+N more` via `getNodeFeatures(node)`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/canvasUtils.ts` (`computeLabelBelowHeight` lines 43–86: account for `?` and multi-line `features` / `+N more` with `condition` fallback)
  - Modify `artifacts/ppro/src/lib/exporters/svgCapture.ts` (`computeExportViewBox` lines 4–27)
  - Modify `artifacts/ppro/src/lib/exporters/legend.ts` (lines 3–44)
  - Modify `artifacts/ppro/src/lib/exporters/pdfExporter.ts` (legend switch around lines 161–232)
  - Modify `artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts` (legend switch around lines 214–288)
  - Modify `artifacts/ppro/src/lib/exporters/pptxExporter.ts` (symbol `?` and legend switch around lines 192–234 and 440–602)
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx` (`legendEntries` lines 305–343)
  - Modify `artifacts/ppro/src/features/pedigree-editor/overlay/LegendPanel.tsx` (`LegendSymbol` and `categories.status` lines 224–229)
  - Create `artifacts/ppro/src/test/unknown-status-render.test.tsx`
  - Modify `artifacts/ppro/src/test/golden-exporters.test.ts`
- **Failing test first:**
  - Create `artifacts/ppro/src/test/unknown-status-render.test.tsx` asserting `NodeShape` renders `?` when `interview.statusUnknown && !affected` is true and renders up to 3 feature lines + `+N more` (falling back to `condition`), `computeLabelBelowHeight()` increases below-symbol height for `?` and multi-line features, and `computeExportViewBox()` expands `maxBelowCenter` for `?` and multi-line features.
  - In `golden-exporters.test.ts`: assert `computeLegendItems()` includes `"Unknown affected status"` (`shape: "question"`).
- **Implementation notes:**
  - Keep `computeLabelBelowHeight()` in `canvasUtils.ts` (lines 43–86) synchronized with `NodeShape.tsx` (lines 525–736) and `computeExportViewBox()` in `svgCapture.ts` (lines 4–27) so collision spacing, sibship label clearance, and fallback SVG bounds account for `?` and up to 4 rendered feature/overflow lines.
  - Add `{ key: "statusUnknown", label: "Unknown affected status" }` in `PedigreeEditorProvider.tsx` and `{ shape: "question", label: "Unknown affected status" }` in `legend.ts` whenever `nodes.some(n => n.interview?.statusUnknown && !n.affected)`. Render the `?` glyph in `LegendPanel.tsx` (in both `LegendSymbol` and `categories.status`), `pdfExporter.ts`, `clinicalReportExporter.ts`, `pptxExporter.ts`, and `NodeShape.tsx`.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/unknown-status-render.test.tsx src/test/golden-exporters.test.ts`.

### Task 2.3: Fix Age Display Formatter (`NodeShape.tsx` & `pptxExporter.ts`)

- **Goal:** Append `"y"` only when `node.age` is a bare number (`/^\d+(\.\d+)?$/`), keeping `~45`, `d. 64`, `40s`, and `6m` untouched.
- **Load skill first:** None — formatting helper only.
- **Files:**
  - Create `artifacts/ppro/src/lib/ageFormatting.ts` (`formatAgeLabel(age?: string): string`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx` (lines 602–607)
  - Modify `artifacts/ppro/src/lib/exporters/pptxExporter.ts` (lines 194–200)
  - Create `artifacts/ppro/src/test/age-formatting.test.ts`
- **Failing test first:** Assert `formatAgeLabel("45") === "45y"`, `formatAgeLabel("1.5") === "1.5y"`, `formatAgeLabel("~45") === "~45"`, `formatAgeLabel("d. 64") === "d. 64"`, `formatAgeLabel("40s") === "40s"`, `formatAgeLabel("6m") === "6m"`, and `formatAgeLabel("") === ""`.
- **Implementation notes:** Keep `formatAgeLabel` shared between `NodeShape.tsx` and `pptxExporter.ts` so canvas and PowerPoint slides never drift.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/age-formatting.test.ts src/test/pptx-genotype.test.ts`.

### Task 2.4: Placeholder Visual Styling & Exclusion from Math and Non-`.ppro` Exports

- **Goal:** Render `isPlaceholder` nodes faintly on the canvas (`opacity: 0.35`, `strokeDasharray: "6 3"`, `data-placeholder="true"`), while excluding them and their incident edges from inbreeding, risk math, thumbnails, and all non-`.ppro` exports (showing an export-modal count notice).
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/lib/placeholderFilter.ts` (`stripPlaceholders(nodes, edges)` + `countPlaceholders(nodes)`)
  - Modify `artifacts/ppro/src/lib/inbreeding.ts` (`calculateInbreeding`, `calculateKinship`)
  - Modify `artifacts/ppro/src/lib/risk-calculator.ts` (`computeRisk`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/RiskCalculatorPanel.tsx` (`RiskPanelSidebar` summary & lists)
  - Modify `artifacts/ppro/src/lib/exporters/dataExporters.ts`, `artifacts/ppro/src/lib/export-formats.ts`, `artifacts/ppro/src/lib/exporters/pptxExporter.ts`, `artifacts/ppro/src/lib/exporters/pdfExporter.ts`, `artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts`, `artifacts/ppro/src/lib/exporters/legend.ts`, `artifacts/ppro/src/lib/generate-thumbnail.ts`
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx` (`data-placeholder="true"`, `opacity={0.35}`, `strokeDasharray="6 3"` — never `"4 3"` or `"3 3"`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/canvas/EdgeLine.tsx` & `SibshipGroup.tsx` (`data-placeholder-edge="true"` when any endpoint is a placeholder)
  - Modify `artifacts/ppro/src/lib/exporters/svgCapture.ts` (`prepareSvgForExport` strips `[data-placeholder="true"]` and `[data-placeholder-edge="true"]` and filters placeholder nodes at lines 146–174; `computeExportViewBox` also excludes `n.isPlaceholder`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/toolbar/groups/export/ExportModal.tsx` (pass `stripPlaceholders(canvasNodes, canvasEdges)` into `PedigreeSummaryPanel` at lines 137–143, and show `"N unasked placeholder(s) excluded from non-.ppro exports"` when `placeholderCount > 0`)
- **Failing test first:** Create `artifacts/ppro/src/test/placeholder-exclusion.test.ts` verifying:
  - A canvas containing real nodes + `isPlaceholder: true` grandparents/parents yields exact same `calculateInbreeding()`, `computeRisk()`, `exportPED()`, `exportHaploPainterCSV()`, `computeLegendItems()`, `computeExportViewBox()`, and `generateThumbnail()` output as the canvas with placeholders omitted.
  - `prepareSvgForExport()` removes `<g data-placeholder="true">` and `[data-placeholder-edge="true"]` elements and ignores placeholder `nodes` for `data-generation-rail` `minX` and fallback viewBox bounds (lines 146–174), without removing real nodes or `"4 3"` twin-candidate cleanup behavior.
- **Implementation notes:**
  - Note: in `NodeShape.tsx`, line 351 (`"4 3"`) is the twin-candidate box and line 337 (`"3 3"`) is the selection box; `svgCapture.ts` (line 126) strips both. Using `strokeDasharray="6 3"` plus `data-placeholder="true"` keeps placeholders safe on canvas and cleanly stripped on export.
  - In `SibshipGroup.tsx`, if any parent in `parentIds` is a placeholder (e.g., before Mother/Father of Proband are promoted), mark the sibship connector group with `data-placeholder-edge="true"` so no dangling parent drop line remains when placeholders are removed from the exported SVG.
  - Filter placeholders in `computeLegendItems()` (`lib/exporters/legend.ts`, lines 3–44) using `stripPlaceholders` so unasked placeholder symbols or statuses never appear in exported legends, and pass filtered `nodes`/`edges` to `PedigreeSummaryPanel` in `ExportModal.tsx` (lines 137–143) so summary counts match exported data.
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/placeholder-exclusion.test.ts src/test/inbreeding.test.ts src/test/risk-calculator.test.ts src/test/golden-exporters.test.ts`
  - Full Phase 2 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 3: Multi-Loop 4+ Generation Consanguineous Fixture & Layout/Inbreeding Verification

**Sign-offs:** **Mandatory `layout-engine-tuning` C4 latency check & `clinical-genetics-review` sign-off**.

### Task 3.1: Create Multi-Loop 4+ Generation Consanguineous Fixture & Verify Inbreeding + Same-Row Layout

- **Goal:** Establish a realistic 25–30 node, 4+ generation consanguineous test fixture containing first-cousin, double-first-cousin, uncle–niece, and stacked intermarriage loops, and verify exact inbreeding math, overlap-free same-row layout, and C4 latency bounds.
- **Load skills first:** `.claude/skills/layout-engine-tuning/SKILL.md` and `.claude/skills/clinical-genetics-review/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/test/fixtures/consanguineous-multiloop-4gen.json`
  - Modify `artifacts/ppro/src/test/inbreeding.test.ts`
  - Modify `artifacts/ppro/src/test/layout-engine.test.ts`
  - Modify `artifacts/ppro/src/test/clinical-layout-eval.test.ts`
  - Modify (only if fixture exposes crossings/overlap failure) `artifacts/ppro/src/lib/crossing-minimization.ts` or `artifacts/ppro/src/lib/auto-layout.ts`
- **Failing test first:**
  - In `inbreeding.test.ts`: load `consanguineous-multiloop-4gen.json`, assert exact analytical $F$ values (including $F = 0.125$ for a single uncle–niece offspring and compounded $(1 + F_A)$ values across stacked loops).
  - In `layout-engine.test.ts` and `clinical-layout-eval.test.ts`: run `computeAutoLayout` and `resolveAndRecenter(..., genIndexOf)` on `consanguineous-multiloop-4gen.json`; assert same-row alignment for the uncle–niece couple (`nodeA.y === nodeB.y`), zero row overlaps (`assertNoRowOverlaps`), convergence without hitting the `N * 4` blow-up fallback, and C4 latency compliance (`large-pedigree.json`, 100-node row, 50-couple wide row, plus the new fixture within `<= ~1.5x` baseline).
- **Implementation notes:**
  - Keep `layout-shared.ts` step 5.5 spouse forcing intact (partners stay on one horizontal row).
  - If `consanguineous-multiloop-4gen.json` exposes avoidable edge crossings in `auto-layout.ts` / `crossing-minimization.ts`, tune crossing minimization on the import/explicit-arrange path only, preserving C1–C5 hot-path invariants (`O(1)` inner collision lookups, `O(N log N)` sweep-line detection, exit-boundary-only DbC checks, `NODE_GAP` rigid couples, and `EPSILON = 0.05` hash quantization).
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/layout-engine.test.ts src/test/clinical-layout-eval.test.ts src/test/inbreeding.test.ts src/test/properties.test.ts`
  - Full Phase 3 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 4: Family Panel Shell, Toolbar Entry, Selection Sync, & Base-Family Seeding

**Sign-offs:** None (pure UI/state & placeholder invariant; verify no clinical math or layout hot-path changes).

### Task 4.1: Ephemeral Panel State, `PropertiesPanel` Gating, & Left-Dock Layout

- **Goal:** Wire `familyPanelOpen`, `familyPanelMode`, and `forcePropertiesPanel` into ephemeral `PedigreeEditorState`, add the toolbar toggle + empty-canvas launch card, and dock the collapsible/resizable panel on the left outside `.canvas-spared`.
- **Load skill first:** None — UI/state only.
- **Files:**
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/types.ts` (`PedigreeEditorState`, `INITIAL_STATE`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx` (lines 202–229 `wantsPropertiesPanelOpen`, lines 656–665 `.canvas-spared` `paddingLeft`, lines 1132–1143 empty-canvas prompt)
  - Modify `artifacts/ppro/src/features/pedigree-editor/toolbar/groups/ClinicalGroup.tsx` & `RibbonToolbar.tsx` & `artifacts/ppro/src/pages/pedigree-canvas.tsx` (add `"Family Interview"` toggle button; keep `NodeGroup` Wizard button untouched)
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel.tsx` (shell with Listen/Sweep segmented header, placeholder progress bar, collapse/resize handle `300–480 px`, default `360 px`)
  - Create `artifacts/ppro/src/test/family-panel-shell.test.tsx`
- **Failing test first:** In `family-panel-shell.test.tsx`, assert:
  - Toggling `familyPanelOpen` and `familyPanelMode` in `pedigreeEditorReducer` does **not** mutate `state.canvas`, `canvas_hash`, `state.history`, or `state.future`.
  - When `familyPanelOpen` is true and `forcePropertiesPanel` is false, selecting a node does not open `PropertiesPanel` (`wantsPropertiesPanelOpen === false`); clicking `"Advanced"` sets `forcePropertiesPanel: true` and opens `PropertiesPanel`.
  - Switching selection resets `forcePropertiesPanel` back to `false`.
- **Implementation notes:**
  - Render `FamilyInterviewPanel` as a sibling **outside** the `.canvas-spared` div (`touchAction: "none"`) in `PedigreeCanvasBody.tsx`, mirroring how `SidePanelDrawer` sits outside it, and adjust `paddingLeft` on `.canvas-spared` when docked open on desktop (`>= 1024 px`).
  - Place the empty-canvas `"Start Family Interview"` card as an HTML overlay outside `<svg>` (inside the canvas container, shown when `canvas.nodes.length === 0 && !familyPanelOpen`) alongside the existing SVG manual shortcut hint.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/family-panel-shell.test.tsx src/test/reducer.test.ts`.

### Task 4.2: Base-Family Seeding, Promotion Invariant, & Two-Way Selection Sync

- **Goal:** Seed the 7-node base family (proband + 2 parents + 4 grandparents as `isPlaceholder: true`) when opening the Family panel on an empty canvas, implement path-to-proband promotion, and sync selection/scroll/pan between the panel and SVG canvas.
- **Load skill first:** None — UI/state only.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/base-family.ts` (`seedBaseFamily()`, `promoteNodeAndPathToProband(canvas, nodeId)`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx` (expose helper or action for opening Family panel + seeding on empty canvas; pan-into-view helper)
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel.tsx`
  - Create `artifacts/ppro/src/test/placeholder-promotion.test.ts`
- **Failing test first:** In `placeholder-promotion.test.ts`, assert:
  - `seedBaseFamily()` creates 7 nodes (proband with `proband: true, isPlaceholder: false`, plus Mother, Father, MGM, MGF, PGM, PGF all with `isPlaceholder: true` and `interview: { statusUnknown: true }` or initial unasked metadata), lays them out cleanly via `computeAutoLayout`, and selects the proband.
  - Expanding/selecting a placeholder row does **not** promote it.
  - Calling `promoteNodeAndPathToProband(canvas, "mgm")` promotes Maternal Grandmother **and** Mother (`isPlaceholder: false`), leaving Father and paternal grandparents as placeholders.
  - Invariant check: no `isPlaceholder: true` node ever has a non-placeholder descendant.
  - Note: smooth-scrolling DOM rows / viewport `viewBox` pan animation is low-value in JSDOM unit tests (JSDOM lacks layout geometry); cover selection state sync in unit tests and real scroll/pan visibility in Phase 9 E2E.
- **Implementation notes:**
  - Never create placeholders in template builders, wizard, or manual canvas shortcuts (`M`/`F`/`U`/`P`).
  - Two-way sync: when `selectedIds` changes from canvas click, scroll the matching outline row ref (`scrollIntoView({ block: "nearest" })`) and expand it; when an outline row is clicked, dispatch `SET_STATE` with `selectedIds: new Set([nodeId])` and center `viewBox` smoothly only if `(node.x, node.y)` lies outside the current `[viewBox.x, viewBox.x + vbW] × [viewBox.y, viewBox.y + vbH]` bounds.
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/placeholder-promotion.test.ts src/test/family-panel-shell.test.tsx`
  - Full Phase 4 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 5: Listen Phase (Outline Grouping, Tap-First Rows, & Non-Modal Relative Creation)

**Sign-offs:** None (check layout hot-path calls use `resolveAndRecenter(..., genIndexOf)` per `layout-engine-tuning`).

### Task 5.1: Non-Modal Instant Relative Helpers (`+Sister`, `+Brother`, `+Child`, `+Partner`, `+Parents`)

- **Goal:** Implement pure graph-mutation helpers for one-tap relative creation that work even when sex is `"unknown"`, never open `AddSiblingDialog`, and keep couples/parents valid.
- **Load skill first:** `.claude/skills/layout-engine-tuning/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/interview-mutations.ts` (`addInterviewSibling`, `addInterviewChild`, `addInterviewPartner`, `addInterviewParents`, `deriveFamilyBlocks`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx` & `context/types.ts` (expose non-modal interview mutation ops without altering `addContextNode` in `use-pedigree-mutations.ts`)
  - Create `artifacts/ppro/src/test/interview-mutations.test.ts`
- **Failing test first:** In `interview-mutations.test.ts`, assert:
  - `+Sister` / `+Brother` on a node with existing parents creates a sibling with `"female"` / `"male"` immediately without triggering `showAddSiblingDialog`, promotes any placeholder ancestors along the path to proband, and calls `resolveAndRecenter` with `genIndexOf` (zero overlaps).
  - `+Sister` / `+Brother` on a founder (no parents, e.g., an aunt/uncle or married-in partner) creates **real** (`isPlaceholder: false`) Mother (`"female"`) and Father (`"male"`) nodes with `interview: { statusUnknown: true }` and connects the sibship cleanly.
  - `+Partner` on a node with `"unknown"` sex succeeds (unlike `addContextNode` which blocks it) and creates a partner with `"unknown"` sex (or opposite sex when known); tapping `+Partner` again adds a second couple edge for half-sibling workflows.
  - `+Parents` creates Mother (`"female"`) and Father (`"male"`) and is a no-op if the node already has 2 parents.
  - `+Child` with 0 partners auto-creates an opposite-sex (or `"unknown"` if source is `"unknown"`) partner; with 1 partner attaches to that couple; with >1 partners takes an explicit `otherPartnerId` (or creates a new partner when omitted).
- **Implementation notes:**
  - Keep `use-pedigree-mutations.ts` (`addContextNode`) untouched so manual canvas shortcuts (`C`, `R`, `B`) keep their exact existing behavior.
  - Derive outline blocks (`Proband & Siblings`, `Parents & Parental Sibships`, `Grandparents`, `Partner(s) & Children`, `Extended / Linked Branches`) purely via BFS/parent-map traversal from the proband in `deriveFamilyBlocks(canvas)`.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/interview-mutations.test.ts`.

### Task 5.2a: Listen Outline Rows (`PersonRow`), Age Keypad Popover, & Keyboard Guard

- **Goal:** Build the tap-first `PersonRow` (sex pills, `Affected`/`†`/`Unknown` toggles, quick-add bar, `"Advanced"` button), `AgeKeypadPopover`, and keyboard shortcut isolation inside the Family panel.
- **Load skill first:** None — UI only.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/PersonRow.tsx`
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/AgeKeypadPopover.tsx`
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel.tsx` (render grouped `PersonRow` items)
  - Modify `artifacts/ppro/src/hooks/use-pedigree-keyboard.ts` (bypass `Space` pan at line 140 inside `[data-family-panel="true"]`, and place the `[data-family-panel="true"]` early-return guard **after** the `if (e.metaKey || e.ctrlKey)` block at lines 147–192 rather than inside the overlay guard at lines 74–86)
  - Create `artifacts/ppro/src/test/family-listen-ui.test.tsx`
- **Failing test first:** In `family-listen-ui.test.tsx`, assert:
  - Clicking `+Sister` three times adds 3 female siblings immediately.
  - Clicking `Unknown` sets `interview.statusUnknown = true` and `affected = false` (distinct from Unaffected).
  - Using `AgeKeypadPopover`: tapping `~`, `4`, `5` stores `"~45"`; tapping `†`, `6`, `4` sets `deceased = true` and `age = "d. 64"`; tapping `40s` stores `"40s"`; tapping `Unknown` sets `interview.ageUnknown = true` and clears `age`.
  - Pressing `m`, `1`, or `Space` while focused inside `[data-family-panel="true"]` or `AgeKeypadPopover` does not fire `use-pedigree-keyboard` canvas node creation or pan, whereas pressing `Ctrl+Z` / `Ctrl+Y` (`Cmd+Z`) inside `[data-family-panel="true"]` still triggers `undo()` / `redo()`.
  - Clicking `"Advanced"` sets `forcePropertiesPanel = true` so `PropertiesPanel` opens.
- **Implementation notes:**
  - Use `@radix-ui/react-popover` (`Popover`, `PopoverContent`) for `AgeKeypadPopover` so `[data-radix-popper-content-wrapper]` suppresses canvas shortcuts while the popover is open, and call `e.stopPropagation()` on keydown inside any inline numeric keypad button.
  - In `use-pedigree-keyboard.ts`, do **not** add `[data-family-panel="true"]` to the overlay early-return at lines 74–86, because that runs before the `Ctrl/Cmd+Z` undo/redo handler (lines 147–168). Instead, skip the `Space` pan capture (line 140) when `activeEl?.closest('[data-family-panel="true"]')` and return on `activeEl?.closest('[data-family-panel="true"]')` immediately **after** the `if (e.metaKey || e.ctrlKey)` block (line 192), keeping `Ctrl+Z` / `Ctrl+Y` working while blocking single-key canvas shortcuts (`0–9`, `M`, `F`, `U`, `P`, `C`, `R`, `B`, etc.).
  - Ensure every interactive row button and keypad button meets `min-h-[44px] min-w-[44px]` (or `min-h-[44px]` for wide buttons), and keep each new module `<= 300` lines and every function `<= 50` lines.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/family-listen-ui.test.tsx`.

### Task 5.2b: Family Feature Chips Editor (`FeatureChipsEditor`) & Collapsed `More` Drawer

- **Goal:** Build reusable family feature chips, free-text feature input with optional onset-age popover, `condition` summary syncing, and the collapsed `MoreDetailsSection`.
- **Load skill first:** None — UI only.
- **Files:**
  - Modify `artifacts/ppro/src/features/pedigree-editor/utils/features.ts` (add `syncConditionSummary(features)` alongside `getNodeFeatures`)
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FeatureChipsEditor.tsx`
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/MoreDetailsSection.tsx`
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/PersonRow.tsx` (mount `FeatureChipsEditor` and collapsed `MoreDetailsSection`)
  - Modify `artifacts/ppro/src/test/family-interview-schema.test.ts`
  - Modify `artifacts/ppro/src/test/family-listen-ui.test.tsx`
- **Failing test first:**
  - In `family-interview-schema.test.ts`: assert `syncConditionSummary(features)` writes a concise comma-joined summary string (or `undefined` when empty) for `node.condition`.
  - In `family-listen-ui.test.tsx`: assert adding a feature via free text updates `node.features`, updates `node.condition` via `syncConditionSummary`, and adds the chip to `CanvasData.familyFeatureChips`; tapping that chip on another person toggles it on/off in one tap; the onset-age popover sets `feature.onsetAge`; and expanding `More` exposes carrier, pregnancy/SAB/stillbirth, twin, adopted, genotype, and clinical notes controls.
- **Implementation notes:**
  - Reuse `AgeKeypadPopover` for the optional onset-age popover, and keep `MoreDetailsSection` collapsed by default.
  - Keep every new module `<= 300` lines and every new function `<= 50` lines (cyclomatic complexity `<= 10`).
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/family-listen-ui.test.tsx src/test/family-interview-schema.test.ts`
  - Full Phase 5 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 6: Offline HPO Autocomplete

**Sign-offs:** None (verify zero network calls & zero PHI logging).

### Task 6.1: Bundle Local HPO Subset, Licensing Attribution, & Autocomplete Combobox

- **Goal:** Provide fast offline HPO term suggestions (`text` + `hpoId`) in the Listen `+ Add feature` input with zero network requests, strict bundle-size control, and zero PHI logging.
- **Load skill first:** None — local data & UI component.
- **Files:**
  - Create `artifacts/ppro/src/data/hpo-terms.json` (curated offline clinical HPO subset: ~2,500–3,500 common clinical terms + synonyms/abbreviations, compact `[id, label]` tuple array; **budget:** `<= 150 KB` raw JSON, `<= 50 KB` gzipped)
  - Create `scripts/build-hpo-subset.mjs` (reproducible generator: reads a pinned official HPO release file, e.g. `hp.json`, keeps only non-obsolete terms under the chosen clinical branches plus their exact synonyms, and writes `hpo-terms.json`; record the release version and the selection rule at the top of the output so the subset can be regenerated and audited)
  - Create `docs/THIRD_PARTY_LICENSES.md` (document the Human Phenotype Ontology source and release version, and copy the **exact licence and citation text from that HPO release** — do not paraphrase or guess the licence type; confirm that bundling a subset inside an Apache-2.0 app is allowed under it before merging)
  - Create `artifacts/ppro/src/lib/hpo-search.ts` (`searchHpoTerms(query: string, limit?: number): Array<{ hpoId: string; text: string }>`)
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FeatureChipsEditor.tsx` (integrate offline HPO dropdown + Enter-for-free-text fallback)
  - Create `artifacts/ppro/src/test/hpo-search.test.ts`
- **Failing test first:** In `hpo-search.test.ts`, assert:
  - Prefix and multi-token substring queries (e.g., `"seiz"`, `"sensorineural"`, `"HP:0001250"`) return relevant `{ hpoId, text }` matches in `< 10 ms`.
  - No `fetch` / `XMLHttpRequest` calls occur during import or search (`vi.spyOn(globalThis, "fetch")` never called).
  - `hpo-terms.json` raw file size is `<= 150 * 1024` bytes and contains no empty IDs/labels.
  - In `FeatureChipsEditor` test: typing an unmatched rare string and pressing `Enter` adds a free-text `PedigreeFeature` without `hpoId`; picking a suggestion stores both `text` and `hpoId`.
- **Implementation notes:**
  - Lazy-load `hpo-terms.json` via dynamic `import()` when the feature input is focused (or keep in a small separate chunk) so initial dashboard load is unaffected.
  - Never log search queries, selected terms, or `hpoId`s to `console` or `recordDiagnostic`.
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/hpo-search.test.ts src/test/family-listen-ui.test.tsx`
  - `pnpm --filter @workspace/ppro run build` (inspect Vite chunk size for `hpo-terms` to confirm `<= 50 KB` gzipped)
  - Full Phase 6 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 7: Sweep Phase (`buildSweepQueue`, Progress Bar, & Question Card)

**Sign-offs:** None (UI & derived interview checklist only).

### Task 7.1: Implement `buildSweepQueue(canvas)` & Sweep Card UI

- **Goal:** Derive an ordered genetic-counseling question queue (1st-degree → 2nd-degree → 3rd-degree) purely from `CanvasData`, drive the `"N of M asked ▸ Next question"` bar, and let clinicians answer or skip in one tap without duplicating questions already answered in Listen.
- **Load skill first:** None — pure derivation & UI.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/sweep-queue.ts` (`buildSweepQueue(canvas): { totalCount: number; answeredCount: number; openQuestions: SweepQuestion[] }`)
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/SweepCard.tsx`
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel.tsx` (wire Listen/Sweep toggle, top progress bar `"N of M asked ▸ Next question"`, and active `SweepCard`)
  - Create `artifacts/ppro/src/test/sweep-queue.test.ts`
- **Failing test first:** In `sweep-queue.test.ts`, assert:
  - On a freshly seeded 7-node base family, `buildSweepQueue()` lists open questions in strict order: proband sex/status/age → Mother & Father vital/affected/age → proband sibship (`"Any brothers or sisters?"`) → proband children (`"Any children?"`) → maternal & paternal grandparents → maternal & paternal aunts/uncles.
  - Answering Mother's status + age during Listen removes Mother's questions from `openQuestions` and increments `answeredCount`.
  - Answering `sibsAsked: "none"` or `sibsAsked: "unknown"` removes `"Any brothers or sisters?"` from `openQuestions`.
  - Adding an adult sibling with no children queues a 2nd-degree nieces/nephews question; adding an aunt/uncle queues `"Any cousins on [side]?"` (`3rd-degree`).
  - Switching between `"listen"` and `"sweep"` preserves all answers and `SweepCard` one-tap buttons (`None`, `+Sister`, `+Brother`, `Unknown`, `Skip`) advance to the next open question (selecting & syncing the target node).
- **Implementation notes:**
  - Track session-local skipped question IDs in `SweepCard` / `FamilyInterviewPanel` component state (ephemeral, not in `CanvasData`), with `"Reset skipped"` when only skipped questions remain.
  - Clicking `"Next question"` on the progress bar switches `familyPanelMode` to `"sweep"` if currently in `"listen"` and focuses the first open question.
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/sweep-queue.test.ts`
  - Full Phase 7 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 8: Consanguinity Tools ("How are they related?" & "Same person" Merge)

**Sign-offs:** `.claude/skills/clinical-genetics-review/SKILL.md` (biological lineage accuracy) & `.claude/skills/layout-engine-tuning/SKILL.md` (hot-path `resolveAndRecenter` / `computeAutoLayout`).

### Task 8.1: "How are they related?" Couple Branch Builder

- **Goal:** Let clinicians specify a couple's biological relationship (`First cousins`, `Second cousins`, `Double first cousins`, `Uncle–niece / Aunt–nephew`, `Not sure`) with ancestor reuse, conditional 1-tap follow-up only when ambiguous, and automatic consanguinity edge typing.
- **Load skills first:** `.claude/skills/clinical-genetics-review/SKILL.md` and `.claude/skills/layout-engine-tuning/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/consanguinity-builder.ts` (`analyzeCoupleLineage`, `applyCoupleRelationship`)
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/RelationshipModalPopover.tsx`
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/MoreDetailsSection.tsx` & `PersonRow.tsx` (partner badge trigger)
  - Modify `artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx`
  - Create `artifacts/ppro/src/test/consanguinity-builder.test.ts`
- **Failing test first:** In `consanguinity-builder.test.ts`, assert:
  - `"Not sure"` sets the couple edge to `type: "consanguinity"` without adding nodes.
  - `"First cousins"` when one partner already has base-family maternal grandparents creates/links parents + one parent from the other partner to those existing maternal grandparents without duplicating them, runs `computeAutoLayout` (or `resolveAndRecenter` if any node is `pinned`), and produces `calculateInbreeding()` $F = 0.0625$ for a child of the couple.
  - `analyzeCoupleLineage()` returns `needsSideFollowUp: true` only when the parent side (`Mother's side` vs `Father's side`) cannot be inferred from existing `parent-child` edges, and `needsOlderGenFollowUp: true` for `"Uncle–niece / Aunt–nephew"` only when neither partner's generation offset is already anchored.
  - `"Double first cousins"` links both parent pairs to two shared grandparent couples ($F = 0.125$ for child).
  - `"Second cousins"` builds/reuses shared great-grandparents ($F = 0.015625$ for child).
  - `"Uncle–niece / Aunt–nephew"` connects the older-generation partner as a sibling of one of the younger partner's parents ($F = 0.125$ for child) and produces `avuncular_union` warning (0 errors) in `validatePedigree()`.
  - `autoDetectConsanguinity` in `reducer.ts` keeps the edge typed as `"consanguinity"`.
- **Implementation notes:** Keep `applyCoupleRelationship` pure inside one `UPDATE_CANVAS` dispatch so `Ctrl+Z` undoes the entire branch addition cleanly.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/consanguinity-builder.test.ts src/test/inbreeding.test.ts src/test/validate-pedigree.test.ts`.

### Task 8.2: "Same person" Atomic Node Merge

- **Goal:** Allow merging two duplicate nodes representing the same person in multi-loop families with lineage/parent-count safety guards and single-step `Ctrl+Z` undo.
- **Load skill first:** `.claude/skills/clinical-genetics-review/SKILL.md` and `.claude/skills/layout-engine-tuning/SKILL.md`.
- **Files:**
  - Create `artifacts/ppro/src/features/pedigree-editor/utils/merge-nodes.ts` (`validateNodeMerge`, `mergeNodes`)
  - Create `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/SamePersonPicker.tsx`
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/MoreDetailsSection.tsx`
  - Create `artifacts/ppro/src/test/merge-nodes.test.ts`
- **Failing test first:** In `merge-nodes.test.ts`, assert:
  - `validateNodeMerge()` rejects merging a node with its own ancestor/descendant (prevents direct-lineage cycle) and rejects merges that would leave any child with `> 2` biological parents or merge placeholders.
  - `mergeNodes()` rewrites `edges` (`sourceId`/`targetId`) and `annotations` (`nodeId`), preserves non-empty `label`/`age`/`dob`/`notes`, unions `features` deduplicated by `hpoId || text`, ORs boolean clinical flags (`affected`, `deceased`, `carrier`, `proband`, `adopted`), removes duplicate `parent-child` and `couple` edges, promotes surviving node if needed, and runs `resolveAndRecenter(..., genIndexOf)`.
  - Dispatching `mergeNodes()` via `pedigreeEditorReducer` `UPDATE_CANVAS` reverts completely in a single `UNDO` action.
- **Verify:**
  - `pnpm --filter @workspace/ppro exec vitest run src/test/merge-nodes.test.ts src/test/reducer.test.ts`
  - Full Phase 8 gates: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run test`.

---

## Phase 9: Tablet Drawer, Touch Ergonomics, E2E Suite, & 5-Minute Speed Check

**Sign-offs:** None (responsive UI & end-to-end verification).

### Task 9.1: Responsive Tablet Slide-Over Drawer (`< 1024 px`) & `44 × 44 px` Touch Audit

- **Goal:** Render the Family panel as a left slide-over drawer with a compact toggle pill (`Family · 6/14`), backdrop tap, swipe-left dismiss, natural finger scrolling outside `touchAction: "none"`, and `>= 44 × 44 px` touch targets.
- **Load skill first:** None — responsive UI & E2E only.
- **Files:**
  - Modify `artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx` (responsive `< 1024 px` drawer positioning, backdrop, compact pill)
  - Modify `artifacts/ppro/src/features/pedigree-editor/panels/family-interview/FamilyInterviewPanel.tsx` (swipe-left touch handler, `44 × 44 px` target audit across all buttons/chips/keypad keys)
  - Modify `artifacts/ppro/src/test/a11y-components.test.tsx` (add axe accessibility check for `FamilyInterviewPanel` in Listen and Sweep modes)
- **Failing test first:**
  - In `a11y-components.test.tsx`: render `FamilyInterviewPanel` in Listen and Sweep modes using the existing `checkA11y(container)` helper (lines 10–13, `expect(results.violations).toEqual([])` — `toHaveNoViolations` is not registered).
  - Note: actual `touchAction`, CSS viewport media queries, and swipe scrolling are low-value in JSDOM because JSDOM lacks layout/computed scroll boxes; verify them in Task 9.2 Playwright E2E.
- **Implementation notes:** Keep the tablet drawer outside `.canvas-spared` (`touchAction: "none"`) with `overflow-y: auto` and `overscrollBehavior: "contain"` so vertical finger scrolling in the outline does not pan the canvas behind it.
- **Verify:** `pnpm --filter @workspace/ppro exec vitest run src/test/a11y-components.test.tsx`.

### Task 9.2: Playwright E2E Suite & 5-Minute Clinical Speed Check

- **Goal:** Verify desktop docked interview, tablet drawer touch scrolling, `.ppro` persistence, zero-PHI logging, and tap-speed target (`~20`-node 3-generation pedigree well under 5 minutes without dragging or manual layout fixes).
- **Load skill first:** None — E2E verification.
- **Files:**
  - Modify `artifacts/ppro/src/main.tsx` (expose `getDiagnosticsReport` on `window` strictly behind `import.meta.env.DEV || import.meta.env.VITE_E2E === "1"`, matching `window.apiClient` at lines 11–13)
  - Create `artifacts/ppro/test/e2e/family-interview.spec.ts`
- **Tests to write & run:**
  1. **Desktop docked flow:** Open empty pedigree → launch Family Interview → verify 7-node base family seeded (`6` `[data-placeholder="true"]` nodes) → set Proband sex, add 2 sisters via `+Sister`, enter age `~45` via keypad, add HPO feature + free-text feature, switch to Sweep, answer remaining 1st-degree questions, reload page, and confirm `.ppro`/IndexedDB persistence and `PropertiesPanel` stayed closed until `"Advanced"` was clicked.
  2. **Consanguinity & merge E2E:** Run `"How are they related?"` (`First cousins`) and `"Same person"` merge with `Ctrl+Z` single-step undo verification.
  3. **Tablet (`768 × 1024`) drawer & touch ergonomics:** Verify drawer overlays canvas without shrinking SVG permanently, compact pill `"Family · N/M"` toggles drawer, list scrolls independently of `.canvas-spared`, and interactive controls report bounding boxes `>= 44 × 44 px`.
  4. **Zero-PHI logging check:** Attach `page.on("console", ...)` and inspect `window.getDiagnosticsReport()` (exposed in `main.tsx` strictly behind `import.meta.env.DEV || import.meta.env.VITE_E2E === "1"`) after entering synthetic patient label/age/HPO text; assert zero occurrences of entered PHI strings in console output or diagnostics metrics.
  5. **Speed check (20-node 3-generation timed run):** Automate the tap-only creation and annotation of a 20-person 3-generation family in `family-interview.spec.ts` without any pointer drag or manual layout action, verifying overlap-free SVG layout and total scripted tap-flow time well below the 5-minute clinical target (e.g., `< 30 s` automated, confirming low tap/dialog overhead).
- **Verify:**
  - `VITE_E2E=1 pnpm --filter @workspace/ppro run build`
  - `pnpm --filter @workspace/ppro run test:e2e`
  - Final full-repo gate: `pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run check:deadcode && pnpm run check:tauri-commands && pnpm run check:migrations && pnpm run test && pnpm run test:native && pnpm run check:rust`.

---

## Phase Dependency Summary

```
Phase 1 (Data Model & .ppro Round-Trip: Tasks 1.1–1.2)
  ├──▶ Phase 2 (Clinical Rules, Unknown Status, Age Fix, Placeholder Exclusion: Tasks 2.1, 2.2a, 2.2b, 2.3, 2.4)
  │       ├──▶ Phase 3 (Multi-Loop 4-Gen Fixture & Layout/Inbreeding Checks: Task 3.1)
  │       └──▶ Phase 4 (Panel Shell, Selection Sync, & Base-Family Seeding: Tasks 4.1–4.2)
  │               └──▶ Phase 5 (Listen Phase: Helpers, Outline Rows, Keypad, Chips, & More: Tasks 5.1, 5.2a, 5.2b)
  │                       ├──▶ Phase 6 (Offline HPO Autocomplete: Task 6.1)
  │                       ├──▶ Phase 7 (Sweep Phase: Queue & Card: Task 7.1)
  │                       └──▶ Phase 8 (Consanguinity Tools & Same-Person Merge: Tasks 8.1–8.2)
  └──────────────────────────────────┴──▶ Phase 9 (Tablet Drawer, Touch Audit, & E2E: Tasks 9.1–9.2)
```

- **Phase 2 depends on Phase 1:** `risk-calculator.ts`, exporters (Task 2.2a), and `NodeShape.tsx` / `canvasUtils.ts` (Task 2.2b) read `features`, `isPlaceholder`, and `interview.statusUnknown`; Task 2.2b also uses `getNodeFeatures` introduced in Task 2.2a.
- **Phase 3 depends on Phase 2:** The 4-generation multi-loop fixture contains an uncle–niece marriage and relies on `avuncular_union` warning validation (Task 2.1) and same-row layout.
- **Phase 4 depends on Phase 1 & Task 2.4:** Seeding uses `isPlaceholder` and relies on placeholder canvas styling (`opacity: 0.35`, `data-placeholder="true"`, `"6 3"` dash).
- **Phase 5 depends on Phase 4:** Listen UI (Tasks 5.2a & 5.2b) mounts inside `FamilyInterviewPanel`, uses Task 5.1 non-modal relative helpers and placeholder promotion rules, and Task 5.2b adds `syncConditionSummary` to `features.ts` for `FeatureChipsEditor`.
- **Phases 6, 7, and 8 depend on Phase 5** (Task 6.1 extends `FeatureChipsEditor.tsx` from Task 5.2b; Tasks 8.1 and 8.2 hook into `PersonRow.tsx` from Task 5.2a and `MoreDetailsSection.tsx` from Task 5.2b; sequential execution keeps `FamilyInterviewPanel.tsx`, `PersonRow.tsx`, and `MoreDetailsSection.tsx` merge-conflict-free).
- **Phase 9 depends on Phases 4–8** to verify the complete desktop + tablet flow end-to-end.

---

## Carried-Over Open Risks

1. **Multi-loop crossing minimization:** Dense 4+ generation intermarriages may force edge crossings; Phase 3 tests `auto-layout.ts` / `crossing-minimization.ts` directly against `consanguineous-multiloop-4gen.json` while guarding C1–C5 hot-path latency.
2. **Older browser `.ppro` re-import:** Opening a new `.ppro` file in an older browser build strips `features`, `isPlaceholder`, `interview`, and `familyFeatureChips` in `sanitizeNode()` / `sanitizeCanvasData()` (since older `CanvasDataSchema` lacks `.passthrough()`) and clears `creator_signature`. Keeping `node.condition` synced to a concise feature summary preserves primary phenotype visibility.
3. **Offline HPO dictionary coverage:** A `<= 150 KB` bundled subset cannot include every rare HPO term; free-text `Enter` entry must remain first-class with zero requirement to select an HPO ID.
4. **Unresolved placeholders at export time:** Clinicians exporting mid-interview might wonder why unpromoted grandparents are missing from PED/PDF/Report; the `"N unasked placeholder(s) excluded"` notice in `ExportModal.tsx` prevents confusion.
5. **DOM SVG cloning vs data filtering:** Because `svgCapture.ts` clones the live `<svg>` DOM directly for SVG/PNG/PDF/ClinicalReport exports, forgetting `data-placeholder="true"` or `data-placeholder-edge="true"` stripping in `prepareSvgForExport()` would leak faint placeholder nodes or dangling edges into exported images.

---

## Out of Scope

- **Wizard deletion:** Keeping `PedigreeWizardDialog.tsx`, `toolbar/groups/wizard/`, the `Wizard` button in `NodeGroup.tsx`, and `wizard.test.ts` intact until clinical validation is complete (to be tagged `wizard-final` and removed in a separate later commit).
- **Separate generation rows for cross-generation couples:** Uncle–niece and aunt–nephew partners stay on one horizontal row (no changes to `layout-shared.ts` step 5.5 spouse forcing, `recenterParents`, or `SibshipGroup.tsx` descent-line anchor).
- **Automatic quadrant symbol fills (`colorQ1`–`colorQ4`)** derived from grouped phenotype categories.
- **Clinic assistant workflow / role-lock screens** and **patient pre-visit intake prefill**.

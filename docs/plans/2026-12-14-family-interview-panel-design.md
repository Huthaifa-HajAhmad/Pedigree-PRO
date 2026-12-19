# Family Interview Panel — Design Document

## 1. Intent and why

Pedigree PRO needs to record a clinical pedigree (a standardized family tree diagram showing biological relationships and medical conditions) as an automatic by-product of a live genetics clinic conversation. Today, building a pedigree during a visit requires either manual canvas drawing (placing shapes, wiring lines, and opening side dialogs) or using the toolbar "Pedigree Builder" wizard ([PedigreeWizardDialog.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/toolbar/groups/PedigreeWizardDialog.tsx)).

The current wizard does not fit real clinical interviews:

- It asks for fixed counts up front across 4–5 modal steps (`WizardSteps.tsx`).
- It supports at most 3 generations and one partner ([wizard/types.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/toolbar/groups/wizard/types.ts)).
- It models full siblings only, marks affected status mechanically on the first $N$ brothers/sisters ([wizard/generator.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/toolbar/groups/wizard/generator.ts#L49-L60)), and labels people generically (`Brother 1`).
- It builds once and closes; clicking "append" drops a separate, unconnected family 200 px to the right.
- It cannot record half-siblings (siblings sharing one parent), twins, pregnancy losses, cousins, grandchildren, consanguinity (partners who share blood ancestors), "Unknown" answers, ages, or phenotype lists.

The Family Interview Panel turns history-taking into one continuous, tap-first workflow beside the live pedigree canvas so a clinician who is not a fast typist can finish a 3-generation family during the visit.

## 2. Users and context

- **Primary user:** A clinical geneticist or physician entering family history face-to-face during a busy clinic visit, using a desktop with keyboard or a touch tablet.
- **Future user (out of scope now):** A clinic assistant may enter initial history later; the design must not block this (no user-role locks or single-user assumptions).
- **Patient population:** Many families are consanguineous across multiple generations with repeated intermarriage loops.
- **Other users:** Researchers and manual drafters who draw pedigrees directly on the canvas with single-key shortcuts (`M`, `F`, `U`, `P`, `S`, `K`, `G`, `C`, `R`, `B` in [use-pedigree-keyboard.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/hooks/use-pedigree-keyboard.ts)). Their canvas workflow must not change.
- **No patient prefill:** There is no patient pre-visit intake form or pre-populated questionnaire.

## 3. Goals, non-goals, and anti-goals

### Goals

- Let a clinician complete a typical 3-generation pedigree of ~20 people in under 5 minutes by tapping, without dragging symbols or fixing layout manually _(designer's call)_.
- Support two seamless phases on one shared family tree: **Listen** (patient talks in any order) and **Sweep** (structured follow-up for remaining unasked relatives).
- Treat **Unknown** as a first-class answer, distinct from **No / Unaffected / 0**.
- Support multi-loop consanguineous families across 4+ generations, including uncle–niece and aunt–nephew partnerships.
- Keep everything 100% local and offline, preserving Pedigree PRO's zero-server privacy and cryptographic provenance (SHA-256 hashes and Ed25519 digital signatures).

### Non-goals

- Patient-facing pre-visit portals or assistant workflow/permission screens.
- Online lookups to external terminology servers.
- Automatic quadrant symbol fills derived from grouped phenotype categories _(designer's call — possible future option, not in scope now)_.
- Changing or replacing manual canvas drawing, node dragging, or keyboard shortcuts.
- Separate generation rows for cross-generation couples (possible later; needs changes to [layout-shared.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/layout-shared.ts#L367-L386) step 5.5 spouse forcing, `recenterParents` in [layout-engine.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/layout-engine.ts#L803-L814), and [SibshipGroup.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/SibshipGroup.tsx#L551-L553) descent-line anchor).

### Anti-goals

- Do not change what happens when a user clicks a node on the canvas (no forced floating form cards).
- Do not write PHI (Protected Health Information: names, ages, dates of birth, diagnoses, HPO terms, notes) to console logs, error boundaries, `localStorage`, or [diagnostics.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/diagnostics.ts).
- Do not store live clinical edits in a side table disconnected from canvas undo/redo and `.ppro` signatures.

## 4. Constraints

- **Offline & zero-PHI:** No network calls. Any autocomplete list (such as HPO terms) must be bundled locally with the app. Never log HPO terms or clinical text.
- **Dual-backend 3-way parity:** Every IPC (Inter-Process Communication) command must maintain exact 3-way equality across `IpcContract` ([ipc-contract.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/api-client-react/src/ipc-contract.ts)), `@workspace/browser-backend` (`sql.js` WebAssembly + AES-256-GCM IndexedDB), and Rust (`src-tauri/src/lib.rs`), per [dual-backend-command](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/dual-backend-command/SKILL.md). Frontend code in `artifacts/ppro/src/` must import IPC only from `@workspace/api-client-react`.
- **Keyboard shortcut isolation:** `use-pedigree-keyboard.ts` listens on `window` and ignores events inside `INPUT`, `TEXTAREA`, `SELECT`, `contentEditable`, and open Radix dialogs/menus/popovers (`[role="dialog"]`, `[data-radix-popper-content-wrapper]`). Any custom keypad or inline editor in the Family panel must either use standard form elements/Radix popovers or stop key propagation when focused so `M`, `F`, `U`, `C`, `R`, `B`, and `0–9` shortcuts do not fire on the canvas behind it.
- **Layout hot-path speed:** Per-edit layout updates (`resolveAndRecenter`, `resolveAllCollisions`) must preserve O(1) inner-loop lookups, O(N log N) sweep-line collision detection, and exit-boundary-only DbC (Design-by-Contract) invariant checks, per [layout-engine-tuning](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/layout-engine-tuning/SKILL.md).

## 5. Approaches considered

| Approach                                  | Description                                                                                               | Trade-offs                                                                                                | Decision   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------- |
| **A. Canvas-first person cards**          | Tapping a node on the canvas opens a floating card to edit fields and add relatives.                      | Direct on empty canvas, but overrides node-click selection and disrupts manual drafters.                  | Rejected   |
| **B. Family outline panel beside canvas** | An indented "Family" outline sits beside the unchanged canvas; edits update the live diagram immediately. | Keeps manual drawing untouched, supports tap-first entry in a scannable list, and shows coverage clearly. | **Picked** |
| **C. Full-screen interview form**         | Step-by-step form with a small diagram preview (same shape as the current wizard).                        | Enforces a fixed script; breaks the open-ended Listen phase when patients jump around the family.         | Rejected   |

## 6. Product owner decisions

- **Outline panel (Approach B):** A docked "Family" outline panel next to the unchanged canvas.
- **Tap-first row actions:** Every person row has big tap buttons: `+Sister`, `+Brother`, `+Child`, `+Partner`, `+Parents`, plus `Affected`, `†` (deceased), and `Unknown`. Tapping `+Sister` three times adds three sisters immediately.
- **Per-person field order:** **Age** first, then **Phenotypes / features**, then **More** (genetic testing, carrier status, notes, twins, pregnancy/loss, adoption).
- **Phenotypes as a list:** Clinicians record phenotypic features (observable clinical signs, symptoms, or diagnoses) as a list per person rather than a single condition string.
- **Symbol fill follows Affected:** Solid symbol fill follows the **Affected** toggle (affected with the primary condition under investigation). Features render as text under the symbol; symbol fill is not derived from the feature list.
- **Base family instead of templates:** Pedigrees started from the Family panel begin with a **base family** — the proband (index patient), both parents, and all four grandparents as faint "not asked yet" placeholders. One tap sets the proband's sex; answering a question about a placeholder or adding a relative below it turns it (and any placeholder on its path to the proband) into a real person, while merely expanding or viewing a row does not promote it. Placeholders never appear in pedigrees started by drawing on the canvas or from templates.
- **"Unknown" affected status (`interview.statusUnknown`) is visible and treated as missing data everywhere:** Render a `?` under the symbol on the canvas ([NodeShape.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx)) and in visual exports, plus a `?` legend entry ([legend.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/legend.ts), [PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L305-L343)). PED export writes missing code `0` instead of unaffected `1` ([dataExporters.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/dataExporters.ts#L45), [export-formats.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/export-formats.ts#L51)). The Mendelian risk calculator ([risk-calculator.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/risk-calculator.ts)) must not treat these relatives as confirmed unaffected (e.g., no autosomal-recessive `2/3` carrier reduction drawn from them), and the clinical report exporter ([clinicalReportExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts#L543-L590)) must report them as `Unknown` rather than `Normal`. Because this changes clinical genetics behavior, it goes through [clinical-genetics-review](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/clinical-genetics-review/SKILL.md).
- **Consanguinity tools:**
  1. **"How are they related?"** on a couple (`First cousins`, `Second cousins`, `Double first cousins`, `Uncle–niece`, `Not sure`) builds the shared ancestor branch automatically, reusing people who already exist.
  2. **"Same person"** merges two duplicate entries that represent the same individual in multi-loop intermarried families instead of duplicating them.
- **Avuncular unions allowed with warning, drawn on the same row for now:** Uncle–niece and aunt–nephew unions must be allowed with a clinical warning instead of being rejected as validation or import errors. Direct-lineage (e.g., parent–child) and sibling unions stay rejected as errors. For now, uncle–niece and aunt–nephew couples stay drawn on the **same** horizontal row (today's behaviour in [layout-shared.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/layout-shared.ts#L367-L386): partners share one row, and the younger partner is drawn up on the older partner's row with a longer descent line from her/his own parents).
- **Multi-loop test fixture:** A test fixture of a consanguineous family with several intermarriage loops across 4+ generations is part of the plan from day one to verify layout and inbreeding calculations.
- **Wizard retirement:** Keep the existing wizard working until the Family panel proves itself in clinic; then delete it (not archived in-repo) in the same commit that makes the panel the default start, tagging the last commit that had the wizard (e.g., `wizard-final`).

## 7. Design

### Panel layout _(dock side, width, and structure: designer's call)_

- **Desktop docking:** The Family panel docks on the **left** side of the canvas (`360 px` default, resizable `300–480 px`, collapsible) as a sibling outside the `canvas-spared` wrapper in [PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L657-L665) (matching how [SidePanelDrawer.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas-body/SidePanelDrawer.tsx) sits outside it at [PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L1289-L1357)), adjusting `paddingLeft` on that wrapper _(designer's call)_. Docking on the left keeps the right-hand `SidePanelDrawer` free for `RiskCalculatorPanel`, `ValidationPanel`, `VersionHistoryPanel`, `SettingsPanel`, and advanced `PropertiesPanel` controls (genotypes, quadrant fills, free-text annotations).
- **Properties panel gating _(designer's call)_:** While the Family panel is open, selecting a row or canvas node does **not** auto-open the right-hand `PropertiesPanel` (today `wantsPropertiesPanelOpen` in [PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L202-L229) opens it automatically on any selection). An **"Advanced"** button in the expanded row opens `PropertiesPanel` explicitly.
- **Top header:**
  - Segmented toggle: **Listen | Sweep**.
  - Sweep progress bar right below the toggle: `"6 of 14 asked ▸ Next question"` _(designer's call)_. Clicking `Next question` switches to Sweep (if in Listen) and jumps to the next open question.
- **Indented outline list:**
  - Organizes nodes into clear family blocks anchored on the proband: **Proband & Siblings**, **Parents & Parental Sibships**, **Grandparents**, **Partner(s) & Children**, and **Extended / Linked Branches**.
  - Each row shows: sex symbol icon, relationship label or name (e.g., `Sister · II-3`), compact status pills (`Affected`, `† d. 64`, `Unknown`, or faint `not asked yet` badge for placeholders), and a one-line summary of age + features.
  - Selecting a row expands its inline controls; tapping another row collapses the previous one (or an optional pin keeps multiple rows open).
- **Entry point:** A `"Family Interview"` toggle button in the ribbon toolbar (and an action card on an empty canvas alongside manual shortcuts) opens the panel and, if the canvas is empty, seeds the 7-node base family with the proband row expanded and a one-tap `Male | Female | Unknown` sex bar at the top.

### Listen phase

- **Open-order capture:** The clinician scrolls or taps any person in the outline (or taps a node on the canvas) as the patient speaks, entering age, features, or status in any order.
- **Instant relative creation:** Tapping `+Sister`, `+Brother`, `+Child`, `+Partner`, or `+Parents` on any row creates the new node and edges immediately in one `UPDATE_CANVAS` action, runs `resolveAndRecenter`, and selects/expands the new person.
  - Unlike `addContextNode` in [use-pedigree-mutations.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/hooks/use-pedigree-mutations.ts#L113-L127) — which opens `AddSiblingDialog` for `"sibling"` and blocks `"child"`/`"partner"` when `sourceNode.type === "unknown"` — the Family panel uses direct non-modal helpers that accept the chosen sibling sex (`"female"` for `+Sister`, `"male"` for `+Brother`) and allow adding relatives even while sex is `"unknown"`.
  - **Sex assignment _(designer's call)_:** Parents created by the panel always receive a biological sex (`Mother = "female"`, `Father = "male"`), and partners default to the opposite sex of the person when the person's sex is `"male"` or `"female"`. Thus the existing `invalid_parent_type` validation error for unknown-sex parents ([validate-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/validate-pedigree.ts#L376-L390)) stays unchanged.
  - If `+Sister`/`+Brother` is tapped on a founder who has no parents yet (e.g., an aunt/uncle or partner), the helper creates **real** parent nodes (`Mother = "female"`, `Father = "male"`) with `interview.statusUnknown = true` so the sibship connects cleanly. Only the 7 base-family nodes can ever be placeholders _(designer's call)_.
  - **Half-siblings:** Tapping `+Partner` on a person with an existing partner adds a second couple edge; tapping `+Child` when multiple partners exist lets the clinician tap which partner is the other parent (or creates a new partner if none is chosen).
- **Placeholder promotion _(designer's call)_:** Only the 7 base-family nodes can ever be placeholders. Expanding or viewing a `"not asked yet"` placeholder row does **not** promote it. Only tapping a status/answer on the placeholder or adding a relative below it sets `isPlaceholder = false` on that node and on every placeholder along its path to the proband. This maintains a strict invariant: a placeholder never has a confirmed descendant, so a flat `isPlaceholder` filter before risk, inbreeding, or exports never cuts confirmed relatives apart.

### Sweep phase

- **Purpose:** Systematically catch any unasked relatives or missing clinical statuses once the patient stops volunteering information.
- **Derived question queue (`buildSweepQueue`):** Computed purely from current `CanvasData` in standard genetic-counseling order:
  1. **First-degree relatives** (parents, full siblings, children):
     - Proband sex (if `"unknown"`), affected/features, age.
     - Mother & Father: living/deceased, affected/unknown, age, features.
     - Proband's sibship: `"Any brothers or sisters?"` (`None (0)` · `+Sister` · `+Brother` · `Unknown`), then vital/affected/age for each sibling missing them.
     - Proband's children: `"Any children?"` (`None (0)` · `+Daughter` · `+Son` · `Unknown`), then status/age per child.
  2. **Second-degree relatives** (grandparents, aunts/uncles, nieces/nephews, half-siblings):
     - Maternal & paternal grandparents (promote placeholder or mark `Unknown` / vital / affected).
     - Maternal & paternal aunts/uncles: `"Mother's brothers/sisters?"` / `"Father's brothers/sisters?"` (`None (0)` · `+Uncle` · `+Aunt` · `Unknown`).
     - Nieces/nephews for adult siblings who have no children recorded yet (`None (0)` · `Add` · `Unknown`).
  3. **Third-degree relatives** (first cousins, grandchildren):
     - Children of recorded aunts/uncles (`"Any cousins on [side]?"` → `None (0)` · `Add` · `Unknown`) and grandchildren if proband has adult children.
- **Skip & resume logic:** Any question already satisfied during Listen (e.g., Mother already has `affected` or `statusUnknown`, an `age` or `ageUnknown`, or a sibship already has `sibsAsked: "none" | "unknown"`) is omitted from the open count. Switching back to Listen at any time preserves all answers.
- **One-tap card:** At the top of the panel in Sweep mode, the active question shows the relative's role (e.g., `Mother's siblings`), large one-tap answer buttons (`None` · `+Sister` · `+Brother` · `Unknown` · `Skip`), and automatically advances to the next open question when answered.

### Per-person data entry

Inside every expanded person row (in exact vertical order):

1. **Header & quick status toggles:**
   - Sex pills (`Male` · `Female` · `Unknown`), optional text label/name, and three large toggles: **Affected** (solid fill), **† Deceased** (diagonal slash), and **Unknown** (sets `interview.statusUnknown = true`, distinct from Unaffected).
   - Quick-add bar directly below: `+Sister` · `+Brother` · `+Child` · `+Partner` · `+Parents` (`+Parents` disabled if two parents already exist).
2. **Age — Number pad popover _(designer's call)_:**
   - Tapping the Age pill opens a compact popover keypad (`0–9`, `⌫`, `Clear`) so tablet users do not need the full system keyboard.
   - Special keys on the keypad: **`~`** (prefixes approximate age, e.g. `~45`), **`†`** (sets `deceased = true` and formats age as age at death, e.g. `d. 64`), **decade shortcuts** (`20s`, `30s`, `40s`, `50s`, `60s`, `70s`, `80s`), and **`Unknown`** (sets `interview.ageUnknown = true`, clears `age`).
   - **Age display fix:** Currently [NodeShape.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx#L602-L607) (and [pptxExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/pptxExporter.ts#L194-L200)) append `"y"` to any `age` string not ending in `"m"` or `"y"`, which would display `"d. 64"` as `"d. 64y"` and `"40s"` as `"40sy"`. Update the formatter to append `"y"` only when `node.age` is a bare number (e.g., `/^\d+(\.\d+)?$/`), keeping `~`, `d.`, and decade forms as typed.
3. **Phenotypes / features _(chips + local HPO: designer's call)_:**
   - **Family feature chips:** Every feature added anywhere in the current pedigree becomes a one-tap chip at the top of the Features section (`CanvasData.familyFeatureChips`). Tapping a chip toggles that feature on the current person in one tap.
   - **Offline HPO autocomplete:** Typing in the `+ Add feature` input filters a bundled local HPO dictionary (stored locally in the app bundle — zero network calls, zero logging). Picking an HPO suggestion stores both the clinician-facing `text` and `hpoId` (e.g. `HP:0000365`). Pressing Enter with free text always works without requiring an HPO match.
   - **Optional onset age:** Adding a feature or tapping an attached feature pill offers an optional `Onset` badge that opens the same number-pad popover (`onsetAge`, e.g. `onset 12y`).
4. **More (collapsed by default) & Advanced:**
   - Carrier toggle, pregnancy / SAB (spontaneous abortion, miscarriage) / stillbirth flags, monozygotic (identical) or dizygotic (fraternal) twin pairing with a sibling, adopted flag, genetic test / genotype rows (`genotype`, `genotype2`, `additionalGenotypes`), clinical notes, consanguinity actions (`How are they related?`, `Same person`), and an **"Advanced"** button to open `PropertiesPanel` explicitly.

### Consanguinity tools

1. **"How are they related?" (on any couple):**
   - Triggered from a partner row's relationship badge or `More` section. Offers five choices: **First cousins**, **Second cousins**, **Double first cousins**, **Uncle–niece / Aunt–nephew**, and **Not sure**.
   - **Conditional follow-up _(designer's call)_:** Asks one follow-up tap (`"Through Mother's side or Father's side?"`, and for uncle–niece `"Who is the older generation?"`) **only when** the side or direction cannot be inferred from existing `parent-child` edges; otherwise it completes in one tap. Maternal vs. paternal lineage matters for X-linked risk ([risk-calculator.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/risk-calculator.ts#L431-L740)) and for reusing the right base-family grandparents.
   - **Not sure:** Sets the couple edge to `type: "consanguinity"` (double bar) without creating speculative ancestors.
   - **Known relationship:** Walks existing parents/grandparents of both partners (`parentsOf` map) and reuses existing ancestors whenever present:
     - _First cousins:_ Ensures both partners have parents; creates/reuses one shared grandparent couple as parents of one parent from each side.
     - _Double first cousins:_ Links both sets of parents to the two shared grandparent couples.
     - _Second cousins:_ Extends one generation further to a shared great-grandparent couple.
     - _Uncle–niece / Aunt–nephew:_ Connects the uncle/aunt node as a sibling of one of the niece/nephew's parents (sharing the niece/nephew's grandparent couple).
   - Runs `computeAutoLayout` (or `resolveAndRecenter` if pinned nodes exist) and lets `autoDetectConsanguinity` in [reducer.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/reducer.ts#L26-L54) keep the couple edge typed as `"consanguinity"`.
2. **"Same person" (node merge):**
   - Triggered from a row's `More` menu (`Same person as…`), showing a searchable list of existing non-placeholder nodes in the pedigree.
   - **Safety guards:** Rejects merges that would create a direct-lineage cycle (merging a node with its own ancestor/descendant) or leave a child with >2 biological parents.
   - **Atomic merge:** Inside one `UPDATE_CANVAS` dispatch (undoable via a single `Ctrl+Z`):
     1. Rewrites all `edges` (`sourceId`/`targetId`) and `annotations` (`nodeId`) referencing the duplicate ID to the target ID.
     2. Combines metadata onto the surviving node: preserves non-empty `label`, `age`, `dob`, `notes`, unions `features` deduplicated by `(hpoId || text)`, and ORs boolean clinical flags (`affected`, `deceased`, `carrier`, `proband`, `adopted`).
     3. Removes the duplicate node and deduplicates identical `parent-child` or `couple` edges.
     4. Re-runs `resolveAndRecenter`.

### Canvas sync _(designer's call)_

- **Two-way selection sync:**
  - Clicking a node on the canvas selects it (`selectedIds`), scrolls the matching row in the Family panel into view, and expands it (without auto-opening `PropertiesPanel` while the Family panel is open).
  - Clicking a row in the Family panel sets `selectedIds` to that node, highlights it on the SVG canvas, and pans the viewport smoothly if the node is off-screen.
- **Canvas rendering updates:**
  - [NodeShape.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx#L724-L735) currently renders a single truncated `node.condition` string (`>18` chars). Update it to render up to 3 compact feature lines from `node.features` (falling back to `node.condition`, showing `+N more` if >3), and render `?` below the symbol (above or alongside label/age) when `node.interview?.statusUnknown` is true (with matching `?` rendering in [pptxExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/pptxExporter.ts)). Update `computeExportViewBox` in [svgCapture.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/svgCapture.ts#L4-L27) so SVG/PDF bounds account for `?` and multi-line feature text.
  - Add a `?` (`Unknown affected status`) legend entry to `legendEntries` ([PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L305-L343)), [LegendPanel.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/overlay/LegendPanel.tsx), [legend.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/legend.ts), [pdfExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/pdfExporter.ts), and [clinicalReportExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts).
  - Placeholder nodes (`isPlaceholder: true`) render with `opacity: 0.35`, an explicit `data-placeholder="true"` attribute, and a distinct dashed stroke such as `"6 3"` on the canvas. Do **not** use `"4 3"` (or `"3 3"`), because [svgCapture.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/svgCapture.ts#L124-L127) deletes every `rect[stroke-dasharray="4 3"]` (intended for the selection box at [NodeShape.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/NodeShape.tsx#L351)) during export. Placeholders are excluded from non-`.ppro` exports anyway, and using `data-placeholder="true"` plus a distinct dash pattern ensures `svgCapture.ts` never accidentally strips real nodes or depends on dash matching.
  - Search (`searchMatches` in [PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L284-L298)) searches `node.features[].text` and `hpoId` alongside `label` and `condition`.

### Tablet behaviour _(designer's call)_

- **Narrow / tablet viewport (`< 1024 px`):** The Family panel renders as a left slide-over drawer overlaying the canvas rather than shrinking the SVG viewport permanently. A compact pill (`Family · 6/14`) toggles the drawer open and closed with one tap (plus backdrop tap or swipe-left to dismiss).
- **Touch ergonomics:** Every interactive button, chip, and number-pad key meets a `44 × 44 px` minimum touch target. Because `touchAction: "none"` is set on both the outer `canvas-spared` wrapper div ([PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L660)) and the `<svg>` ([PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L763)), the Family panel/drawer must live outside that wrapper so finger scrolling works naturally.

### Wizard retirement

- Keep `PedigreeWizardDialog.tsx`, `toolbar/groups/wizard/`, and the `Wizard` button in [NodeGroup.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/toolbar/groups/NodeGroup.tsx#L117-L143) working unchanged while the Family panel is validated in clinic.
- Once the Family panel has proven itself in clinical use, create a git tag (e.g., `wizard-final`) on the last commit containing the wizard, then in one commit delete `PedigreeWizardDialog.tsx`, `toolbar/groups/wizard/`, `src/test/wizard.test.ts`, and the toolbar button, making the Family panel the default starting flow for new pedigrees.

## 8. Data model changes

### How canvases are persisted and signed today

In SQLite ([001_initial.sql](file:///C:/Users/HSA19/Pedigree%20PRO/lib/db/migrations/001_initial.sql#L29-L40), [pedigreeCommands.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/browser-backend/src/commands/pedigreeCommands.ts#L68-L93), and `artifacts/ppro/src-tauri/src/commands.rs`), each pedigree stores its entire diagram as a JSON string in `pedigrees.canvas_data`, along with `canvas_hash` (SHA-256 of `JSON.stringify(canvas)`) and an Ed25519 `creator_signature` over `canvas_hash` computed in [PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L148-L194). Saved snapshots in `pedigree_versions` also store `canvas_data` and `canvas_hash`.

Although [002_clinical_annotations.sql](file:///C:/Users/HSA19/Pedigree%20PRO/lib/db/migrations/002_clinical_annotations.sql) defines a `pedigree_node_annotations` table (including `hpo_terms`), today it is **only** read on `.ppro` export ([importExportCommands.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/browser-backend/src/commands/importExportCommands.ts#L121), [export.rs](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src-tauri/src/export.rs#L132)), written on `.ppro` import ([import_native.rs](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src-tauri/src/import_native.rs#L271)), and cleared on `delete_pedigree`. The editor UI never queries it, and `IpcContract` has no commands for it.

### Proposed schema additions (`CanvasData` & `PedigreeNode`)

Add optional fields in [types.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/canvas/types.ts):

```ts
export interface PedigreeFeature {
  id: string;
  text: string;
  hpoId?: string;
  onsetAge?: string;
}

export interface NodeInterviewMeta {
  statusUnknown?: boolean;
  ageUnknown?: boolean;
  featuresUnknown?: boolean;
  sibsAsked?: "none" | "unknown" | "done";
  childrenAsked?: "none" | "unknown" | "done";
  parentsUnknown?: boolean;
}
```

- On `PedigreeNode`: add `features?: PedigreeFeature[]`, `isPlaceholder?: boolean`, and `interview?: NodeInterviewMeta`.
- On `CanvasData`: add `familyFeatureChips?: Array<{ text: string; hpoId?: string }>`.
- **Keep UI state out of the signed pedigree _(designer's call)_:** Panel open/closed state (`familyPanelOpen: boolean`), active tab (`familyPanelMode: "listen" | "sweep"`), and explicit Advanced-panel trigger state stay in ephemeral `PedigreeEditorState` ([context/types.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/types.ts#L12-L84)), **not** in `CanvasData`. Putting UI state inside `CanvasData` would change `canvas_hash`, trigger auto-save, overwrite an imported `.ppro`'s `creator_signature` ([PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L148-L176)), and add undo steps to `UPDATE_CANVAS` ([reducer.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/reducer.ts#L121-L136)) whenever a clinician toggles the panel or switches modes.

### Comparison: `(a)` fields inside `CanvasData` vs `(b)` `pedigree_node_annotations` via IPC

| Criterion                      | (a) New optional fields on `PedigreeNode` / `CanvasData` **(Recommended _(designer's call)_)**                                                                | (b) `pedigree_node_annotations` table via IPC                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Undo / redo**                | Automatic via `pedigreeEditorReducer` (`history` / `future` snapshots of `CanvasData`), keeping node merges, relative adds, and feature edits atomic.         | Requires custom inverse SQLite mutations synchronized with `history` / `future`.                                                             |
| **`.ppro` signing & versions** | Covered automatically by `canvas_hash`, `creator_signature`, `pedigree_versions`, and encrypted sharing (`sharingCommands.ts`).                               | Excluded from `canvas_hash`, `creator_signature`, and `pedigree_versions`; cannot verify tampering or restore features from history.         |
| **Dual-backend parity cost**   | Zero new SQLite migrations or IPC commands; only `sanitizeNode`, `sanitizeCanvasData`, and `CanvasDataSchema` updates in `importExportCommands.ts`.           | High: requires SQL migration for `onset_age` / `is_placeholder` / `interview` plus 3-way Rust, browser `sql.js`, and `IpcContract` handlers. |
| **Migration of `condition`**   | Lazy fallback: if `features` is absent and `condition` is non-empty, display `condition` as the first feature and keep `condition` synced to a short summary. | Requires two-way synchronization between `canvas_data.nodes[].condition` and SQL rows.                                                       |

### Consequence for `.ppro` signing, sanitization, and backward compatibility

- **Required updates when adding `CanvasData` & `PedigreeNode` fields:**
  - `parseCanvas()` in [helpers.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/utils/helpers.ts#L56-L85) copies node fields explicitly (and currently omits `color2`, `colorQ1`–`Q4`, and `stillbirth`). Update `parseCanvas()` to preserve `features`, `isPlaceholder`, `interview`, and `familyFeatureChips`.
  - `CanvasDataSchema` in [importExportCommands.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/browser-backend/src/commands/importExportCommands.ts#L45-L55) does **not** use `.passthrough()`, and `sanitizeCanvasData()` ([importExportCommands.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/browser-backend/src/commands/importExportCommands.ts#L373-L384), also applied to `version_history` at [importExportCommands.ts](file:///C:/Users/HSA19/Pedigree%20PRO/lib/browser-backend/src/commands/importExportCommands.ts#L457-L462)) strips unknown top-level canvas fields, while `sanitizeNode()` (`~L288–316`) whitelists node fields. Therefore, add `familyFeatureChips` to `CanvasDataSchema` and `sanitizeCanvasData()`, and add `features`, `isPlaceholder`, and `interview` to `sanitizeNode()`; otherwise browser `.ppro` import strips them, makes `canonicalJson(rawCanvas) !== canonicalJson(ped.canvas_data)`, and silently discards `creator_signature` (whereas Rust `import_native.rs` keeps raw bytes via `Box<RawValue>`).
  - Add `features`, `isPlaceholder`, and `interview` to `ExportNode` in [exporters/types.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/types.ts) and update visual-diff comparisons in [PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L610-L620).
- **Backward compatibility:**
  - _Older `.ppro` files in the new app:_ All new fields are optional; `parseCanvas` defaults `isPlaceholder` to `false` and reads `condition` as a legacy feature item. Original `canvas_hash` and `creator_signature` verify untouched.
  - _New `.ppro` files in older app versions:_ Older Rust `import_native.rs` preserves raw JSON, while older browser builds drop unknown top-level fields in `sanitizeCanvasData()` (`L373–384` and `L457–462`, before `CanvasDataSchema` at `L45–55` parses them without `.passthrough()`) and drop unknown node fields in `sanitizeNode()` (clearing `creator_signature` without crashing). Keeping `node.condition` synced to a concise feature summary ensures older versions, `legendEntries` ([PedigreeEditorProvider.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/context/PedigreeEditorProvider.tsx#L317-L340)), and [clinicalReportExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts) continue to display primary phenotype text.

## 9. Validation, clinical math, exports, and layout changes

1. **Allow avuncular unions with a warning ([validate-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/validate-pedigree.ts#L490-L562)):**
   - Keep `sibling_marriage` (shared biological parent), direct-lineage `incest_union` (one partner is an ancestor of the other), and `invalid_parent_type` (`pregnancy`, `sab`, `unknown`, `stillbirth` at [validate-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/validate-pedigree.ts#L376-L390)) as `severity: "error"`.
   - Split avuncular detection (`isAvuncular`, uncle–niece / aunt–nephew) out of `incest_union` into a warning (e.g., `type: "avuncular_union"`, `severity: "warning"`), noting elevated autosomal recessive risk.
   - **Real-code pitfall:** `getGenLevels()` (`validate-pedigree.ts:45-127`) forces couple partners onto the same generation (`genOf.set(partnerId, currGen)`), and layout drawing also places cross-generation couples on one row. Because neither `getGenLevels()` nor the drawn Y row reflects cross-generation offsets, avuncular detection must compute biological generation distance from `parent-child` edges (ancestor depth). Exclude `avuncular_union` edges from `invalidEdgeIds` (`validate-pedigree.ts:568-569`) so an allowed consanguinity double-bar is not painted as a red dashed error edge on the canvas ([PedigreeCanvasBody.tsx](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/features/pedigree-editor/PedigreeCanvasBody.tsx#L1011)). Update [clinical-genetics-review](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/clinical-genetics-review/SKILL.md) and `validate-pedigree.test.ts` to match.
2. **Preserve avuncular unions on import ([import-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/import-pedigree.ts#L174-L240)):**
   - Simply changing avuncular unions to `severity: "warning"` is **not** enough: [validate-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/validate-pedigree.ts#L568-L569) collects `invalidEdgeIds` from **all** issues including warnings (`duplicate_edge` at `L195–201` and `same_sex_couple` at `L480–486` both include `edgeIds`), and `toCanvasData()` in [import-pedigree.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/import-pedigree.ts#L195) drops every edge in `invalidEdgeIds` (then `L220–222` drop any node left orphaned).
   - Because `duplicate_edge` and `same_sex_couple` rely on `invalidEdgeIds` for canvas warning highlights (`PedigreeCanvasBody.tsx:1011, 1027`), keep those warnings in `invalidEdgeIds`, exclude `avuncular_union` edges from `invalidEdgeIds` in `validate-pedigree.ts`, **and** update `import-pedigree.ts:195` to filter out only `errorEdgeIds` from `severity === "error"` issues (mirroring how `errorNodeIds` is already filtered at `import-pedigree.ts:212-214`). This keeps uncle–niece couples intact on PED, CSV, and HaploPainter imports while surfacing the warning and preserving `droppedSummary` for true errors (`sibling_marriage`, direct-lineage `incest_union`, cycles).
3. **Same-row consanguineous layout ([layout-shared.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/layout-shared.ts#L367-L386), `layout-engine.ts`, `auto-layout.ts`):**
   - Keep today's same-row partner placement where step 5.5 (`layout-shared.ts:367-386`) aligns couple partners onto one row and the younger partner in an uncle–niece marriage is drawn up on the older partner's row with a longer descent line from their own parents.
   - Verify crossing minimization and spacing in `auto-layout.ts` / `layout-engine.ts` on 4+ generation multi-loop families while preserving all C1–C5 layout invariants ([layout-engine-tuning](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/layout-engine-tuning/SKILL.md)): O(1) collision-loop lookups, O(N log N) sweep-line detection, rigid couple spacing (`NODE_GAP`), `genIndexOf` passed to `resolveAllCollisions`, DbC checks only at exit boundaries, and `N * 4` / `EPSILON = 0.05` oscillation bounds.
4. **Placeholder exclusion in analysis and exports:**
   - Filter out `node.isPlaceholder === true` (and edges attached to placeholders) before running `calculateInbreeding()` ([inbreeding.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/inbreeding.ts)), `computeRisk()` ([risk-calculator.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/risk-calculator.ts)), and exports (`PED`, `JSON`, `PDF`, `PPTX`, `PNG`, `SVG`, `ClinicalReport`). Because only the 7 base-family nodes can be placeholders and a placeholder never has a confirmed descendant, a flat `isPlaceholder` filter never disconnects confirmed relatives. Native `.ppro` export/save retains placeholders so clinicians can resume unfinished interviews.
5. **Unknown affected status (`interview.statusUnknown`) in clinical math and exports:**
   - **Risk calculator ([risk-calculator.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/risk-calculator.ts)):** Extend `RCalcNode` (`L5–11`) and `computeRisk` (`L744–750`) to accept `interview?: { statusUnknown?: boolean }` and treat `statusUnknown` nodes as missing data everywhere — in particular, `calcAR` (`L300–341`) must not apply the `2/3` `(given unaffected)` carrier reduction when affected status is unknown, nor treat `statusUnknown` relatives as confirmed unaffected.
   - **PED export ([dataExporters.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/dataExporters.ts#L45), [export-formats.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/export-formats.ts#L51)):** Emit phenotype code `"0"` (missing) instead of `"1"` (unaffected) whenever `node.interview?.statusUnknown` is true (and `!node.affected`).
   - **Clinical report exporter ([clinicalReportExporter.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/clinicalReportExporter.ts#L543-L590)):** Include `statusUnknown` individuals in `clinicalNodes` (`L543`), output `"Unknown"` instead of `"Normal"` in `statusParts` (`L587–590`), show `features` in the condition column, and include the `?` legend entry via [legend.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/lib/exporters/legend.ts). Review all changes under [clinical-genetics-review](file:///C:/Users/HSA19/Pedigree%20PRO/.claude/skills/clinical-genetics-review/SKILL.md).

## 10. Testing plan

- **Multi-loop consanguineous fixture (Day 1):** Add `artifacts/ppro/src/test/fixtures/consanguineous-multiloop-4gen.json` — a 4+ generation pedigree (~25–30 nodes) containing first-cousin, double-first-cousin, uncle–niece, and stacked intermarriage loops.
- **Layout & performance (`layout-engine.test.ts`, `clinical-layout-eval.test.ts`):** Verify `computeAutoLayout` and `resolveAndRecenter` stay overlap-free and terminate without hitting `N * 4` oscillation fallbacks on the multi-loop fixture with the uncle–niece couple on one row, and meet C4 latency bounds.
- **Inbreeding & risk (`inbreeding.test.ts`, `risk-calculator.test.ts`):** Verify `calculateInbreeding()` computes exact $F$ across multi-loop chains (including $F = 0.125$ for a single uncle–niece union and `(1 + F_A)` compounding across loops), verify `isPlaceholder` nodes are excluded from $F$ and Mendelian risk calculations, and verify `interview.statusUnknown` relatives are treated as missing data (no AR `2/3` carrier reduction drawn from them).
- **Validation & import (`validate-pedigree.test.ts`, `import-pedigree.test.ts`):** Update the avuncular test ([validate-pedigree.test.ts](file:///C:/Users/HSA19/Pedigree%20PRO/artifacts/ppro/src/test/validate-pedigree.test.ts#L182-L208)) to expect `type: "avuncular_union"` and `severity: "warning"` (with its edges excluded from `invalidEdgeIds`), keep `sibling_marriage`, `invalid_parent_type`, and 4-gen direct-lineage `incest_union` as `severity: "error"`, and add an `import-pedigree.test.ts` test verifying PED/CSV import preserves uncle–niece couples with an `avuncular_union` warning without dropping edges or nodes.
- **Exporters, `?` rendering, & clinical report (`ped-export.test.ts`, `golden-exporters.test.ts`, `clinicalReportExporter`, `NodeShape` / `legend`):** Verify `?` renders under `statusUnknown` symbols on the canvas and in visual exports, verify the `?` legend entry in both canvas and export legends, verify PED export writes `0` instead of `1` for `statusUnknown` (updating golden tests), and verify `clinicalReportExporter.ts` outputs `"Unknown"` status and the `?` legend entry.
- **Placeholder invariant test:** Unit-test that only the 7 base-family nodes can ever be placeholders, expanding/viewing a placeholder row does not promote it, answering a question or adding a relative below promotes the node and every placeholder on its path to the proband, and no placeholder ever has a confirmed descendant.
- **`.ppro` round-trip & signing (`ppro-signature-contract.test.ts`, Rust `import_native.rs`):** Verify canvases carrying `features`, `isPlaceholder`, `interview`, and `familyFeatureChips` pass `sanitizeNode`, `sanitizeCanvasData`, and `CanvasDataSchema` and preserve exact `canvas_hash` + `creator_signature` on both browser and desktop import, while toggling `familyPanelOpen` / `familyPanelMode` in `PedigreeEditorState` does not alter `canvas_hash` or add undo steps.
- **Panel & E2E tests:** Unit-test `buildSweepQueue` (skipping answered/unknown items), one-tap `+Sister`/`+Brother` (including real `statusUnknown` parents for founders), `"How are they related?"` ancestor reuse and conditional side/direction follow-up, age keypad (`~45`, `d. 64`, `40s` display without stray `y`), `"Same person"` merge + `Ctrl+Z` undo, and `PropertiesPanel` staying closed while the Family panel is open until `"Advanced"` is tapped. Add Playwright E2E tests (`VITE_E2E=1`) covering desktop docked mode, tablet slide-over drawer scrolling, and zero-PHI logging.

## 11. Designer's calls

- Left-docked collapsible Family panel on desktop (`360 px` default) leaving `SidePanelDrawer` on the right untouched.
- Suppressing auto-open of the right-hand `PropertiesPanel` on selection while the Family panel is open, with an explicit `"Advanced"` button inside the expanded row.
- Tablet (`< 1024 px`) slide-over drawer outside the `touchAction: "none"` canvas wrapper, with one-tap hide and `44 × 44 px` touch targets.
- Sweep bar format at top of panel: `"6 of 14 asked ▸ Next question"`.
- Touch number-pad popover for Age (`~`, `†` for `"d. 64"`, decade chips `20s`–`80s`, `Unknown`).
- Reusable family feature chips + optional onset-age number pad.
- Bundled offline HPO dictionary for zero-network, zero-log autocomplete alongside free text.
- Two-way selection and scroll sync between SVG canvas and Family outline.
- Only the 7 base-family nodes can ever be placeholders; expanding or viewing a row does not promote it — only tapping a status/answer or adding a relative below promotes the placeholder and its path to the proband, guaranteeing no placeholder has a confirmed descendant.
- Exclusion of `isPlaceholder` nodes from exports, risk calculation, and inbreeding coefficients.
- Panel-created parents always receive biological sex (`Mother = female`, `Father = male`), and partners default to the opposite sex when the person's sex is known, leaving `invalid_parent_type` validation unchanged.
- `"How are they related?"` asks one follow-up tap (`Mother's side` vs `Father's side`, and `Who is the older generation?` for uncle–niece) only when the side or direction cannot be inferred from existing `parent-child` edges; otherwise it completes in one tap.
- Keeping UI state (`familyPanelOpen`, `familyPanelMode`) in ephemeral `PedigreeEditorState` (`context/types.ts`) and storing only clinical fields (`familyFeatureChips`, node `features`, `isPlaceholder`, `interview`) inside signed `CanvasData` / `PedigreeNode` rather than `pedigree_node_annotations`.
- Optional quadrant fills from ≤4 grouped feature categories deferred out of scope.
- Success target: 3-generation pedigree (~20 people) in under 5 minutes without dragging or manual layout fixes.

## 12. Left to the builder

- Choosing the bundled offline HPO subset size/compression and matching algorithm (prefix vs substring/fuzzy).
- Visual styling tokens, indent connector lines, and exact branch-builder edge cases in `"How are they related?"` (e.g., when one partner has only a single parent recorded).
- Whether `node.condition` mirrors all features comma-joined or only the primary feature for legacy display.
- Exact tablet breakpoint and swipe-to-dismiss gesture details.
- Future mapping of optional ≤4-category feature groups onto `colorQ1`–`colorQ4` if added later.

## 13. Open risks

- **Multi-loop crossing minimization:** Dense 4+ generation intermarriages can force crossings; crossing-minimization sweeps in `auto-layout.ts` must be tuned against the multi-loop fixture.
- **Older browser `.ppro` re-import:** Importing a new `.ppro` file into an older browser build strips new fields in `sanitizeNode()` and `sanitizeCanvasData()` (`CanvasDataSchema` lacks `.passthrough()`) and clears `creator_signature` (mitigated by keeping `node.condition` populated).
- **Offline HPO gaps:** A trimmed local HPO dictionary will not cover every rare term; free-text entry must stay effortless.
- **Unresolved placeholders at export time:** Clinicians may overlook an unpromoted placeholder if they export mid-interview; a subtle `"N unasked placeholders excluded"` indicator at export prevents confusion.

## 14. Living Pedigree Studio

Family Interview opens the pedigree canvas with a person finder and four tabs. The interview panel sits beside the canvas on wide screens and below it when space is limited.

- **Build family** lets the interviewer add relatives, edit personal details and record relationships between partners.
- **Questions** adapts to the recorded family structure, age and prior answers. An explicit unknown answer counts as answered.
- **Relations** shows English and optional Arabic kinship terms. The route explorer lists connections shortest first, including partnerships. It pauses long searches and keeps earlier routes visible when the interviewer continues.
- **Summary** separates conflicting details from unanswered questions and optional family link checks. Select a marker to open the person's details. Interview markers and spotlight dimming are excluded from the exported drawing.

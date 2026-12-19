---
name: clinical-genetics-review
description: Use when modifying Mendelian risk formulas, kinship/inbreeding coefficients, pedigree validation rules, or clinical file exporters/importers.
---

# Clinical Genetics & Pedigree Math Review Guide

Clinical genetics code in Pedigree PRO directly informs genetic counseling and must remain mathematically sound and standard-compliant.

## Mathematical Models (`inbreeding.ts`, `risk-calculator.ts`)

- **Kinship & Inbreeding (`inbreeding.ts`):**
  - Use topological-order lazy-memoized tabular kinship (`phi(i, j)` via `createKinshipEvaluator`), accounting for `(1 + F_A)` across multi-generation loops. When evaluating risk or kinship across multiple family members (`RiskCalculatorPanel.tsx`), build one `KinshipEvaluator` once and pass `{ preStripped: true, kinshipEvaluator }` to `computeRisk` so the pedigree DAG is not rebuilt $N$ times.
  - Cycles must return `0` safely without infinite recursion.
- **Hardy-Weinberg & Recessive Equilibrium (`risk-calculator.ts`):**
  - Derive mutant allele frequency under Wright's equilibrium `q^2(1 - F) + qF`, `P(Aa) = 2pq(1 - F)` when carrier prevalence `P_c <= 0.5`.
  - Combine IBD risk with population carrier risk via `2F + (1 - 2F)P_c`, and clamp all probabilities into `[0, 1]`.

## Validation & Data Gate (`validate-pedigree.ts`, `import-pedigree.ts`)

- Detect direct-lineage `incest_union` and `sibling_marriage` errors via cycle-safe ancestor BFS; classify uncle–niece / aunt–nephew (avuncular) pairings by biological parent-child depth (not couple-collapsed generations) as `avuncular_union` warnings excluded from `invalidNodeIds`/`invalidEdgeIds` so they are preserved on import; cousin unions remain supported and must not trigger `incest_union` or `avuncular_union`.
- When import drops cycles/unsupported edges or orphan records before layout, record and surface counts in `droppedSummary` (`PreviewStep.tsx`).

## Provenance & Clinical Interoperability (`exporters/`, `importExportCommands.ts`, `import_native.rs`)

- Never strip or mutate legacy canvas fields before computing/checking `canvas_hash` Candidates against Ed25519 signatures. Normalize wire edges to domain unions only at editor load (`parseCanvas` -> `toDomainEdge`).
- Verify changes against golden fixtures: `ppro-signature-contract.test.ts`, `golden-exporters.test.ts`, `risk-calculator.test.ts`, `inbreeding.test.ts`, `validate-pedigree.test.ts`, `clinical-layout-eval.test.ts`, and Rust `cargo test -p pedigree-pro`.

# Pedigree layout and clinical calculation audit

> This is the audit that started the layout work, kept as a record. Several findings below have since been fixed, and the timings are out of date. Current layout timings are in `baseline.json` next to this file; the current code map is in `AGENTS.md`.

| Severity | Finding | Source | Impact and evidence | Confidence |
|---|---|---|---|---|
| High | A model can report a phenotype as if genotype and penetrance were known. XLR handling of affected women and paternal XLD transmission have been corrected. Other AD and XLD branches still infer heterozygosity. | src/lib/risk-calculator.ts, calcAD and calcXLD | A displayed 50% may be conditional on a genotype the pedigree does not establish. | High, code inspection and clinical regression tests |
| High | The collision solver can return success without checking a document boundary or convergence. | src/lib/layout-engine.ts, resolveAllCollisionsChecked | Two fixed sweeps. Dense500 edit spans 563,992 px. A viewport width is a centering hint in existing callers. | High |
| High | Moving each person's descendants separately duplicates work in overlapping pedigrees. | src/lib/layout-engine.ts, resolveAllCollisionsChecked and recenterParents | Dense500 edit collected 3,648 subtrees, built 615 relationship maps and took 1,183 ms. | High |
| Medium | A drag still calculates paths for many unaffected families. | canvas/SibshipGroup.tsx and EdgeLine.tsx | 53.1 ms mean in Chromium across 32 frames for 200 people. No collision or crossing-minimization sweeps ran. | High for this machine |
| Fixed | A reachable ancestry cycle could hang clinical report generation. Some risk estimates and assumptions disappeared from the PDF. | src/lib/exporters/utils.ts and clinicalReportExporter.ts | PDF generation now rejects cycles and prints all result entries and assumptions, with page breaks. A reverse-ordered 500-person chain took 5.49 ms before and 0.42 ms after. | High |
| Fixed | A failed layout could consume editing history or emit notifications during a React state update. | Editor reducer, graph and mutation hooks, import and wizard | Tested successful rollback, including consecutive failed actions, with no lost undo or redo history. | High for tested callers |

## Execution paths and cost

N is the number of people, E the number of relationships and B the largest generation. Costs below distinguish complete operations from individual sorting and traversal steps. Dense-fixture timings are empirical. They cannot establish a worst-case bound.

| Path and order | Inputs, changes and result | Cost or remaining source of repeated work |
|---|---|---|
| 1. Edit, resolveAndRecenter | Sanitize nonfinite coordinates. When affected IDs are provided, restrict movement outside their neighborhood. Pack rows, minimize crossings, pack again, reorder partners, then recenter families. | Two explicit packs plus the packs inside family centering. A full edit does substantially more than collision detection. |
| 2. Row packing, shared by both paths | Clone the input positions, build relationships and descendant sets, partition by provided generation or rounded Y. Collect partner and twin groups, sort by order or X, form anchored blocks, merge adjacent constraints and apply their target positions. Propagate displacement to descendants. | Stack packing is linear in the number of sorted blocks. Sorting simple groups is O(B log B). Sorting comparisons can rescan whole groups. A chain has quadratic total descendant-set size. Grouping distinct shifts currently scans previous keys, up to O(B^2). Each shifted root can trigger another full subtree traversal. |
| 3. Crossing reduction, both paths | Build endpoint references and incident edges. Score adjacent candidate orders, skip pinned units and keep ties stable. | Candidate scoring compares incident segments against other segments. Dense rows can still cost more than linear time per candidate. Previous exact-position checks covered 300 seeded comparisons. |
| 4. Partner order and family centering | swapCouplePartners checks relative orientation and pins. The family loop runs recenterParents, packs when changed and tracks snapped positions. It packs again, evens sibling spacing, centers children, optimizes kinks, then packs the final result. | Partner ordering has a nested scan of edges. Family and child passes build maps and traverse overlapping descendant or ancestor sets. optimizeKinks filters the whole node array to find peers of each candidate movement. |
| 5. Optional improvements | evenOutSiblingSpacing dry-runs sibling/subtree shifts. recenterAllChildren moves children toward the parent midpoint. The final pass can retain earlier packed positions if a proposal expands too far. | Multiple candidate groups can inspect the same people and rows. Rollback limits width growth but can leave a child off-center. The child-centering collision call also merits a custom twin-gap propagation test. |
| Local insertion and space clearing | findInsertPosition sorts one row and scans occupied intervals. insertNodeWithCollisionResolution appends a person and edges, computes generations, packs and recenters. makeSpaceAtX shifts a suffix. | O(N + B log B) for insertion-point search. O(N) for one suffix shift. The insertion wrapper also pays for the full packing/centering sequence and uses the older array-returning API. |
| Arrange, computeAutoLayoutChecked | Validate cache inputs and pins, index edges, compute generations and anchor Y. Group and order founders, estimate subtree widths, order generation groups and place initial coordinates. Apply the barycenter passes, minimize crossings, pack with genOf, reorder partners, recenter and write finalized coordinates to the cache. | Hashing cache input reads O(N+E) data on each invocation. Founder and generation placement can collect overlapping subtrees. orderNodesForGen scans groups inside its comparison function and uses linear membership searches for twins' spouses. getEffectiveParentXs walks parents and their partners. Barycenter ordering also sorts each row. |
| Drag | The benchmark verified movement across the measured frames. The sampled frames reused connector data, recalculated affected React/SVG geometry, and handled the final pending movement on release. | 32 drag updates, 31 distinct rendered positions, 66 graph builds, 2,720 family-path builds and 3,400 couple-geometry calculations. Frame intervals 33.4 to 83.3 ms. These include browser scheduling and rendering. |
| Clinical calculations | Autosomal kinship uses parental averages and an inbred individual's adjusted diagonal. X kinship separates maternal and paternal transmission. Reports distinguish unavailable evidence from a numerical zero. | Both kinship tables have quadratic size. The X calculator constructs the autosomal table to obtain its traversal order. computeRisk also constructs it to validate the input, including modes that do not need it. |

## Measurement

Five timed runs after warm-up, median in milliseconds. Counters come from a separate instrumented run. A merge counts an adjacent block constraint, not a distinct overlapping pair. The regression55 fixture is the large fixture after an initial arrange. Heap peaks were not sampled. The raw browser timing baseline of 11.94 seconds per drag frame was supplied by the earlier benchmark run.

| Fixture | Path | Baseline ms | Current ms | Overlaps | Width px | Sweeps | Merges | Subtrees | Graph builds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| row100 | collision | 3.407 | 0.763 | 0 | 9583.2 | 2 | 97 | 100 | 1 |
| row100 | edit | 10.793 | 2.180 | 0 | 9583.2 | 6 | 277 | 100 | 7 |
| row100 | arrange | 10.742 | 2.788 | 0 | 10230.0 | 4 | 0 | 0 | 7 |
| large | collision | 1.984 | 0.581 | 0 | 1645.6 | 2 | 30 | 53 | 1 |
| large | edit | 19.502 | 5.804 | 0 | 1532.7 | 12 | 156 | 203 | 41 |
| large | arrange | 23.120 | 5.514 | 0 | 1572.2 | 10 | 25 | 170 | 41 |
| regression55 | collision | 0.642 | 0.279 | 0 | 1572.2 | 2 | 7 | 0 | 1 |
| regression55 | edit | 12.595 | 4.478 | 0 | 1572.2 | 12 | 53 | 90 | 41 |
| regression55 | arrange | 20.916 | 6.122 | 0 | 1572.2 | 10 | 25 | 170 | 41 |
| wide256 | collision | 8.595 | 2.597 | 0 | 24684.0 | 2 | 263 | 256 | 1 |
| wide256 | edit | 33.115 | 5.300 | 0 | 24684.0 | 6 | 615 | 256 | 6 |
| wide256 | arrange | 40.621 | 6.143 | 0 | 28050.0 | 4 | 0 | 0 | 6 |
| dense200 | collision | 7.057 | 2.944 | 0 | 106842.8 | 2 | 67 | 200 | 1 |
| dense200 | edit | 518.105 | 149.849 | 0 | 105139.6 | 16 | 303 | 1562 | 255 |
| dense200 | arrange | 335.597 | 68.353 | 0 | 4177.8 | 12 | 184 | 914 | 174 |
| dense500 | collision | 17.981 | 6.926 | 0 | 563992.4 | 2 | 171 | 498 | 1 |
| dense500 | edit | 4570.958 | 1183.171 | 0 | 563992.4 | 16 | 661 | 3648 | 615 |
| dense500 | arrange | 2464.103 | 483.919 | 0 | 10318.0 | 12 | 453 | 3312 | 414 |

## Acceptance and adversarial cases

- C4 passed for every measured per-edit fixture. C5 is reflected in separate edit and arrange timings. The hot loop has no full-node-array clone per collision. Repeated subtree traversals and shift-key searches prevent sign-off on C1 through C3.
- Generation-indexed packing receives genOf on arrange. Without it the solver uses Y buckets. Spouse grouping uses a both-have-parents or neither-has-parents rule. Cycle breaking in generation assignment is a drawing fallback, and its tie-break depends on component iteration order. Earlier fixes exclude edges to missing people.
- The 0.05 snap grid and family oscillation hash agree. Shift grouping and movement still compare against 0.01. The outer collision pass always does two sweeps. Neither a no-collision certificate nor a general proof of rigid spacing follows from the fixture results.
- Pinned conflicts now have a checked result. Both-axis document bounds need their own input. Reusing the viewport as a right edge would reintroduce the existing wide-row regression. Two coincident pins and a row wider than its document cannot be fixed by clipping individual X positions.
- Large sibships with twins stress grouped sorting, custom gaps and spouse ordering. Deep vertical chains stress descendant sets and numbering. Multiple cousin unions reuse descendant subtrees. A founder married into a later generation stresses the difference between ancestry and partnership. Disconnected components stress deterministic ordering and cache keys. Several affected branches stress how evidence about siblings and partners is combined. The 500-person fixture covers neither every topology nor every combination of pins and bounds.
- Browser standalone was exercised by the production drag benchmark. The changed calculations and canvas code are shared by the desktop webview. The clinical PDF test generates real PDF bytes; native save dialogs and completed disk writes were not exercised. The desktop registers the dialog and filesystem plugins and grants save/write permissions. No native application build was performed.

## Three changes to prioritize

1. Carry evidence and assumptions alongside each genetic estimate. Distinguish variant transmission from symptoms, require a stated penetrance model for clinical risk, and test all four inheritance modes through the panel and PDF.
2. Replace the independent centering and collision corrections with one row-packing operation over rigid groups. Accept explicit document dimensions independently of the viewport. Return a typed failure for impossible bounds or pins. Terminate on valid spacing or proven nonprogress and validate the result through edit, arrange and import.
3. Reuse a relationship index across the edit operation and invalidate only connector geometry dependent on moved people. Rerun the same fixtures and the production drag benchmark, including frame percentiles and rebuild counts.

The main design problem is allowing each centering pass to move individuals independently and asking a later pass to restore family constraints. That makes one pass undo another. Parent centering should be a preference within the feasible positions left by pins, rigid groups, bounds and minimum spacing.

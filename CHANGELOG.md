# Changelog

All notable changes to the Pedigree PRO project.

## [Unreleased]

### Added

- **Family Interview Studio**: a bilingual (English and Arabic) pedigree interview with adaptive questions, relationship tracing and a consistency review. Select two people (Shift-click, or long press on a tablet) to see how they are related, link them as a couple, set them together, separated or divorced, add their child, or mark siblings as twins.
- **Arabic in PDF exports**: both PDF exports are set in the Cairo font, so Arabic names, titles and notes print correctly. The clinical roster shows each person's relationship to the proband in English and Arabic.
- **Quick search**: press Ctrl+K (Cmd+K on a Mac) or use the sidebar search to open any pedigree or patient. The sidebar also lists the charts open in the editor.
- **Bent lines can be fixed with one click**: a line that cannot go straight down to a child gets a faint highlight. Click it to see the fixes that work for it: move the child, put a partner on the other side, make room, or tidy the whole chart. The highlight never appears in exports.
- **Relatives not asked about yet are explained**: after you close the Family interview, a small note says how many dashed relatives are left and that risk results and exports leave them out. Resume the interview or remove them with one click.
- **Colleagues**: send an invite link once, and after your colleague accepts, choose their name in the Share window. Only they can open such a link, even if it is forwarded. Both of you see the same 24-digit code, which you compare by phone to be sure nobody stepped in between.
- **Open shared link**: paste a share link on the dashboard or the Pedigrees page to open it inside the app. Desktop users need this for links locked to their key, which a web browser cannot open.
- **Every active share link is listed**: the Share window shows each link with its own expiry and its own Revoke button. Creating another link no longer makes you lose the earlier one.
- **Choose when a share link expires**: 1 hour, 1 day, 7 days (as before) or 30 days.
- **The recipient sees who sent the pedigree**: the sender's name is inside the encrypted link and is shown as "not verified".
- **Password for .ppro files**: choose "PRO Backup with password" in the Export window to encrypt the file. The Share window offers it too when a link cannot be made. Import asks for the password. Nobody can recover a forgotten password, and older versions of the app cannot open these files.
- **Share log**: the app's database now records each new link and each revoked link, on desktop and in the browser.
- **Keyboard and trackpad guide on an empty chart**: a small keyboard shows the drawing keys, and an animated trackpad plays each gesture the chart supports: move around, zoom, select people, open the person menu. Pick a gesture to keep it on show. It stays still if your system asks for less motion.

- **Symptom suggestions that work offline**: adding a feature in the interview suggests terms from the Human Phenotype Ontology (HPO, release v2026-12-09). Nothing typed leaves the device.

### Changed

- **Share links leave out earlier versions**: tick "Include earlier versions" to send them. A .ppro file export still includes them.
- **Deleting a pedigree turns its share links off**: the delete window says how many links still work. Tick "Keep the links working" to leave them open until they expire. If a link cannot be turned off, the pedigree is not deleted.
- **Viewing a shared pedigree needs no profile**: the app asks for one only when you save the pedigree.
- **The .ppro export is described correctly**: without a password the file is not encrypted, and the Export window now says so.
- **Some risk results differ from 1.5.1**: in recessive mode an affected parent now always passes the variant on, and an unaffected parent whose own parents are both carriers counts as a 2 in 3 carrier. People with unknown status are no longer treated as unaffected. Uncle–niece and aunt–nephew couples are accepted, with a warning.
- **Faster large charts**: dragging, panning, automatic layout and risk results are much quicker on large families.
- **Clearer fields and dropdown lists**: text fields have a softer focus ring, and every dropdown list in the app now opens in the app's own style.
- **Simpler sidebar status line**: it shows "Encrypted on this device" and the version. "Online" is gone, because a banner already tells you when you are offline.
- **New look across the app**: neutral greys, a framed white page inside a grey shell, round buttons, near-black main buttons, and the accent colour kept for selections and data. It covers every page, dialog and editor panel, in light and dark mode.
- **Dashboard shows the family chart**: on wide screens, selecting a pedigree in the list shows its chart, saved versions and structure issues beside it. Double-click, Enter or "Open pedigree" opens it. On narrow screens the list opens pedigrees directly, as before. Rows show how many people are marked affected, tabs separate pedigrees with and without a patient, and the preview adds people by generation and the proband. The four number cards are now one summary line.
- **First-run setup redesigned**: one screen with linked labels, Enter-to-submit, inline errors and a live "Signed by" pedigree preview. The confirmation (sharing-key fingerprint with copy or reveal, plus a browser-only data warning) now actually stays on screen, and finishing keeps the URL you opened, such as a share link. If the local profile list can't be read, a retry screen appears instead of first-run setup.
- **Canvas feature tour removed**: empty pedigrees now show a non-blocking "Start this pedigree" panel inside the canvas (Interview the family, Quick-build wizard, Start from a template, real shortcut hints, and All shortcuts, which opens the Help Center on Shortcuts). It disappears once the first person exists.

### Fixed

- When the sharing service cannot be used, the Share window now says so and offers a .ppro file. Before, it made a link that never expired and could not be revoked. Links already sent that way still open.
- Those older links, when made in the browser, can now be opened on another device.
- Signed pedigrees shared or exported from the desktop app can be saved again. Before, the app reported a failed integrity check.
- Saving a shared pedigree in the browser keeps the creator's key together with the creator's signature, so the saved copy can be shared again.
- The Share window has room for its form on a phone.
- Opening a shared link that is locked for someone else now says so. Before, it could show an empty pedigree. Expired links and connection problems also get a clear message.
- The Share window no longer cuts off its buttons when the link is long.
- Browser-mode profile creation no longer leaves an unsigned duplicate profile when the private key can't be stored.
- Space activates a keyboard-focused button again instead of starting a canvas pan.
- Adding a sibling in the interview no longer stretches the sibship or moves partners apart.
- The clinical report identifies people by their diagram label (such as II:5), shows married-in partners in the right generation, and continues long notes and annotations on the next page.
- Small families are centred in read-only charts, such as shared links.
- The Pedigrees list shows and sorts patients by name instead of by number, and the search boxes on the Pedigrees and Patients pages show their hint text.
- In dark mode, the editor tabs and other controls on the light canvas are readable.
- A child's line no longer bends because a neighbour's partner is in the way: a partner without parents on the chart moves to the free side of their spouse. Pinned people never move.
- "Arrange unpinned" and automatic layout after an edit no longer move pinned people.
- Relationship types are written in full (Consanguinity, Separated) instead of being cut short.
- Export file names keep non-Latin letters and avoid names Windows cannot use.
- A dashed relative becomes a normal one as soon as you record something about them anywhere in the editor, so risk results and exports include them. Before, this only worked inside the interview.
- Choosing a clinical status anywhere in the editor, including "Unaffected" in the side panel, now counts as an answer. Before, risk results and PED exports could still treat the status as unknown.
- Lines no longer bend when only one parent of a couple is recorded: on screen they still start from the middle of the couple.

---

## [1.5.1] — 2026-12-14

### Fixed

- **Universal macOS Desktop Packaging**: Restored `darwin-arm64` and `darwin-x64` native binaries for `rollup`, `@tailwindcss/oxide`, and `lightningcss` in `pnpm-workspace.yaml`, enabling universal Apple Silicon + Intel macOS desktop builds alongside Windows and Linux.

---

## [1.5.0] — 2026-12-14

### Added & Redesigned

- **Chronicle Dashboard & Viewport-Pinned Collapsible App Shell**: Pinned the shell to `h-dvh` with a collapsible `240px`/`60px` sidebar rail persisted via `safe-local-storage`, an accessible mobile drawer (`inert` isolation + focus restoration), modular dashboard (`DashboardHeader`, container-responsive `StatsGrid`, `RecentPedigrees` with miniature glyphs, `RecentPatients`, day-grouped `ActivityFeed`, `QuickCreateDialog`), and an upward-anchored `ProfileDock` / `ProfileMenu` with sharing key copy and Light/Dark switching.
- **App-Wide Flat Chronicle Modal Overhaul**: Audited and redesigned every dialog across the app (`ShareModal`, `ExportModal`, `HelpCenterDialog` + interactive `ShortcutTester`, `TemplateLibraryDialog` with live SVG thumbnails and twin-group/annotation preservation, `PedigreeWizardDialog`, `ImportDialog`, `FeatureTourModal`, `InbreedingInfoModal`, `AutoLockModal`, `ConfirmDialog`, `ErrorDialog`, and page modals), resolving focus restoration, keyboard-guard regressions, and active-share revocation/key validation.
- **On-Canvas Double-Click Quick Settings & Hover Hints**: Added a portaled, screen-locked `CanvasQuickSettingsPopover` for instant styling of genotypes, labels, ages, node symbols, relationship lines, sibship bars, and generation rails, paired with screen-space prolonged-hover hint pills (auto-retiring after 3 uses) and a Properties panel grace window eliminating Click-1 side-panel races.
- **Rebuilt Minimap & Active Tab Closing**: Rebuilt `Minimap` with uniform projection scaling, a true clamped camera viewport, `pointerCancel`-safe dragging, remarriage-safe family grouping, and a live zoom `%` + `Fit` footer. Fixed closing the active tab so fallback navigation, atomic `closeOtherTabs`, persisted `ppro_closed_tabs`, and `pedigree?.id === id` hydration guards work reliably.
- **Node Appearance Panel, Tab Bar, Context Menu & Add Siblings**: Added live miniature clinical SVG symbol previews, unified vivid/pastel palettes, direct-click 2×2 quadrant editing, dual-split color swapping, and human-readable node names. Replaced skeuomorphic tabs with a compact tab dock, compacted the viewport-clamped context menu with inline quick swatches, simplified Add Siblings with a birth-order strip, and fixed `Ctrl`/`Cmd`/`Shift` multi-select.
- **Cascading Descendant Drag & Remarriage Layout Stability**: Cascaded couple drag offsets to all descendants with synced generation rails, aligned new parent Y placement, prevented married-in founder couple collapse, and preserved left-to-right remarriage alignment and descendant centering when adding children.
- **Crash-Safe Key Rotation, Vault Key Protection & Share Payload Limits**: Journaled desktop `PRAGMA rekey` via atomic `data.key.pending` with automatic startup recovery and cleanup on erase, refused silent key regeneration over existing encrypted desktop/browser databases, and enforced a 10 MB streaming decompression limit on shared links.

---

## [1.4.2] — 2026-12-10

### Clinical & Validation Hardening

- **Topological Kinship DP & Mendelian Risk**: Replaced shallow inbreeding heuristics with cycle-safe topological kinship DP (`calculateKinship` / `calculateInbreeding`) and wired Wright's inbreeding equilibrium (`q²(1−F) + qF`) into `risk-calculator.ts`.
- **Cycle-Safe Incest Validation & Import Summaries**: Upgraded `validate-pedigree.ts` to arbitrary-depth ancestor BFS rejecting unsupported incestuous unions and surfaced `ImportDroppedSummary` in the import preview before saving.

### Security, Parity & Reliability

- **3-Way IPC Parity & Cross-Runtime Provenance**: Introduced a single-source typed `IpcContract` enforcing exact 44/44 command parity across React, browser WASM, and Tauri Rust backends, preserved omitted nullable fields in Rust partial updates, and verified raw-payload `.ppro` Ed25519 signatures prior to schema normalization across both runtimes.
- **Storage, Vault Recovery & Sealed Share Secrets**: Prevented write loss on racing saves or malformed imports, kept encrypted desktop databases recoverable across restore/rekey/erase workflows, sealed persisted share secrets, and reported partial erasure accurately.
- **Discriminated Edge Union & Zero-PHI Diagnostics**: Split `PedigreeEdge` into `CoupleEdge | ParentChildEdge`, added dev/test exit-boundary `assertLayoutPostconditions`, and introduced a bounded zero-PHI diagnostics ring buffer with one-click Copy Diagnostics recovery in error boundaries.

---

## [1.4.1] — 2026-11-18

### Fixed & Improved

- **Export Fidelity**: Restored dropped node detail and geometry in PPTX output, emitted valid unique individual IDs in Linkage PED exports, preserved unanchored free-floating annotations on custom templates, and removed empty node prefixes for free annotations.
- **Database-Synced Canvas Tabs & Editor Fixes**: Synchronized open canvas tabs with stored database pedigrees, restricted genotype italics strictly to written gene names, aligned accessible sex controls, prevented self-loops during bulk couple creation, and stopped parsing the `"No patient"` sentinel as a numeric patient ID.
- **Self-Contained Encrypted SQLite Builds**: Enabled Perl/OpenSSL-free static SQLite3 Multiple Ciphers desktop builds across Windows, macOS, and Linux.

---

## [1.4.0] — 2026-08-16

### Added

- **Line Crossing Bridges ("Line Hopping")**: Orthogonal intersection detection between vertical sibling drop lines and relationship lines, rendering arc jump bridges to eliminate visual ambiguity.
- **Clinical Nomenclature (SAB & Stillbirth)**: Corrected Spontaneous Abortion (SAB) representation to a clinical triangle shape ($\triangle$) and implemented sex-specific Stillbirth (SB) symbols with diagonal slashes and validation.
- **Multi-Family Generation Rails**: Connected-component decomposition for multi-family workspaces with independent Roman numeral generation rails (`I`, `II`, `III`) per family.
- **Cross-Tab Copy & Paste**: Clipboard support for copying pedigree subtrees or selected individuals across different tabs and projects.
- **Subtree Alignment & Equal-Gap Distribution**: Family-aware vertical/horizontal alignment guides and equal-gap horizontal spacing for sibling groups and founders.
- **Apache 2.0 Open-Source Governance**: Standardized open-source licensing, zero-knowledge encrypted relay links, and comprehensive community documentation.

### Security & Hardening

- **Desktop Data Protection**: Prevented silent database recreation on key mismatch with automatic quarantine-to-backup; synced OS keychain during master key rotation.
- **Zero-Knowledge Link Sharing**: Implemented client-side ephemeral symmetric key encryption (AES-256-GCM) with key embedded solely in URL hash fragments and 7-day cloud relay TTL.
- **Encrypted Local Drafts & Backups**: Enforced fail-closed draft encryption with backward-compatible schema migration, sanitized localStorage templates, and AES-256-GCM encrypted database backups in browser mode.
- **Dual-Mode Provenance Verification**: Added Ed25519 signature checks to browser-side pedigree import to match native desktop parity.
- **Web & CI Security Headers**: Configured strict CSP, HSTS, and frame protection on Cloudflare Pages; hardened GitHub Actions workflow with scoped permissions and strict test gating.

---

## [1.3.5] — 2026-07-25

### Added

- **Dynamic Layout Spacing Controls**: Added sliders for "Between Gen Gap" and "Sibship Drop Height" with smooth live canvas updates.
- **Topological Layout Optimization**: Upgraded auto-layout engine with Kahn's topological sort, longest-path layering, and LRU layout caching.
- **Visual Quadrant Shading Editor**: Redesigned quadrant customization with an interactive 2x2 grid selector and secondary color picking.
- **Infant Age in Months**: Custom age suffixes (`4m`) and automatic DOB calculation in months for infants under 1 year.
- **Inbreeding Clinical Guidance Modal**: Evidence validation dialog citing Wright (1922) and Bennett et al. (2021).

---

## [1.3.0] — 2026-07-10

### Added

- **Coefficient of Inbreeding ($F$)**: Dynamic calculation of Wright's inbreeding path coefficients across multi-generation pedigrees.
- **Linkage / GATK PED File Support**: Bi-directional import and export for standard `.ped` files.
- **Pedigree Templates Gallery**: Save and manage local pedigree structure templates.
- **Trackpad Pinch-to-Zoom Fix**: Resolved Windows trackpad gesture consumption in desktop Tauri builds.

---

## [1.2.5] — 2026-06-15

### Added

- **Genotype Customization Support**: Canvas support for rendering genotypes dynamically below pedigree nodes. Added settings for genotype font size (8px–24px), symbol offset, and colors for mutant (+), wild-type (-), and separator (/) symbols.
- **Segmented Panel Controls**: Replaced traditional radio buttons with interactive segmented button selectors with custom icons for Gender and Affection Status in both Properties Panel and Node Quick-Edit Popover.
- **Interactive Feature Tour**: Added onboarding feature tour modal (`FeatureTourModal`) highlighting offline privacy, rapid shortcuts, genotype customization, risk calculation, and peer-to-peer sharing.
- **Canvas Layout Integration**: Relocated the pedigree `TabBar` inside the canvas container for a cleaner view and updated overlays like the Minimap to align correctly with collapsible side panels.
- **Theme-Adaptive Inputs**: Configured dynamic theme loaders to add/remove the `.dark` class to `document.documentElement` for Tailwind-like styling, and custom styled all range inputs across light, dark, and specialized themes.
- **Skeuomorphic Planner Tab Design**: Redesigned the tab bar and canvas page with a cream paper texture and stacked index-tab aesthetic; tab visuals now use 3D gradients with a white background, no dividing border, scaled-up sizing, lightened inactive tint, and aligned corner radii for a cohesive planner look.

## [1.2.2] — 2026-06-13

### Added

- **Cross-Platform macOS Build**: Full support for macOS builds, WebView2 zoom reset guards, platform-specific compilation, and cross-platform home directory configuration.
- **Pedigree Wizard**: Added a guided step-by-step pedigree creation wizard dialog.
- **Onboarding Setup Screen**: Wired a setup screen showing configuration options for new profiles instead of a blank canvas.
- **Profile deletion safety checks**: Included key revocation warning notifications and dialogs when deleting profiles.
- **Layout Adjustments**: Added the `evenOutSiblingSpacing` layout arranging algorithm and spouse placement optimizations.

## [1.2.0] — 2026-06-08

### Added

- **Unified Sidebar**: Consolidated version timeline scrubber and session history list into a single vertical panel.
- **Visual Diff Engine**: Added visual delta highlighting for node/edge additions, deletions, and updates on the canvas.
- **Minimap Enhancements**: Re-rendered canvas bounds correctly and clipped minimap overflow.

## [1.1.0] — 2026-05-24

### Added

- **Accessibility Benchmarks**: Implemented axe-core automated accessibility tests, context menu keyboard navigation controls, focus traps, and semantic ARIA labeling.

---

## [0.1.0] — 2026-05-03 (Phase 0–1 Complete)

### Added

#### Trust & Identity (ADR-001)

- Local encrypted profiles with Ed25519 keypairs replacing centralized `users` table
- OS-native keychain integration via `tauri-plugin-keystore`
- Cryptographic provenance: all mutations signed with profile private key
- Zero-knowledge relay for encrypted colleague-to-colleague sharing

#### Schema Re-engineering (ADR-002)

- Dual-column migration strategy: old `*ById` + new `*_key` / `*_signature` columns
- Content integrity: SHA-256 `canvas_hash` on all pedigree versions
- Clinical annotation extension: `pedigree_node_annotations`, `pedigree_phenotypes`
- Deprecated `users` table, `share_token` column, legacy `*ById` FKs

#### Database Encryption (ADR-003)

- SQLCipher AES-256-CBC with HMAC-SHA1 page-level integrity
- PBKDF2-HMAC-SHA512 key derivation (256,000 iterations)
- Migration version tracking (`_migrations` table)
- Persistent device UUID in `app_preferences`
- Key rotation via `PRAGMA rekey`
- Database backup/restore with safety backups

#### Infrastructure & Distribution (ADR-004)

- Tauri desktop application (Windows, macOS, Linux)
- Cloudflare Workers zero-knowledge relay (free tier)
- `.ppro` export format with cryptographic provenance
- GitHub Actions CI/CD for multi-platform builds

#### Rust Backend (37 Tauri Commands)

- Full CRUD: profiles, patients, pedigrees, versions
- Dashboard stats + recent activity with computed `node_count`
- Encrypted export/import (.ppro + legacy .db)
- Async relay client (HTTP POST/GET/DELETE)
- Database management: backup, restore, key rotation
- Activity logging for all mutations (profile create/switch/delete, pedigree CRUD)

#### Two-Path Import Architecture

- **Path A (Native):** `.ppro` import with Ed25519 signature verification
- **Path B (Legacy):** Legacy SQLite migration with dual-write, user name preservation, content hashing

#### Frontend (React + TypeScript)

- Unified API adapter (Tauri `invoke()` vs web `fetch()` mode detection)
- 27 adapter-based React Query hooks with auto-invalidation
- Profile Manager page (create/list/delete local profiles)
- Dashboard with adapter hooks, activity log, profile count
- Import Dialog supporting three modes: PED/CSV, Pedigree PRO .ppro, legacy .db
- Share Modal with zero-knowledge relay integration
- Navigation updated: Profiles replaces deprecated Users

#### Crypto Library

- Ed25519 key generation, signing, verification (`@noble/ed25519`)
- SHA-256 content hashing (`@noble/hashes`)
- AES-256-GCM symmetric encryption (Web Crypto API)
- PBKDF2 key derivation for browser mode
- Renamed functions with deprecation aliases
- Documented sealed box interop gap

#### Compliance

- HIPAA Technical Safeguards mapping (COMPLIANCE-HIPAA.md)
- GDPR data minimization by design
- Zero-cost infrastructure ($0/month within free tiers)

### Changed

- `export.rs`: Split into export-only module; import logic moved to `import_native.rs` and `import_legacy.rs`
- `commands.rs`: Complete rewrite with signatures, node_count, activity logging, DB management
- `db.rs`: True PBKDF2, verified keystore writes, migration tracking, backup/restore/rotation
- `lib/crypto/src/index.ts`: Renamed `sealData` → `encryptAesGcm`, added deprecation aliases
- `Layout.tsx`: Profiles nav replaces Users
- `App.tsx`: `/profiles` route replaces `/users`

### Deprecated

- `users` table and `/users` route (kept for migration window)
- `share_token` column in `pedigrees` table (moved to relay)
- Legacy `*ById` columns (dual-write preserved until Phase 0-D cleanup)
- `sealData`, `unsealData`, `sealForRecipient`, `unsealFromSender` TS functions (aliases preserved)

### Remaining (Deferred to Phase 1+)

- Client-side libsodium sealed box encryption for sharing (TS ↔ Rust sealed box interop)
- Profile switcher UI component (active profile indicator in sidebar)
- Rust compilation verification (requires Tauri SDK toolchain)
- Integration and E2E tests
- Pedigree editor pages migration to adapter hooks (existing generated hooks still functional)

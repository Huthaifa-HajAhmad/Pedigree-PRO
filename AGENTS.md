# Pedigree PRO — Agent Guide

## Architecture

Pedigree PRO is a zero-server clinical pedigree editor. It runs in two modes:

1. **Tauri desktop** (`tauri`): Rust backend + SQLite3 Multiple Ciphers in SQLCipher 4 compatibility mode (local filesystem)
2. **Browser standalone** (`browser`): sql.js WASM SQLite + IndexedDB persistence + Web Crypto API

The frontend uses a unified adapter (`lib/api-client-react/src/adapter.ts`) that detects the runtime mode and routes all data operations to the appropriate backend. No REST API, no Postgres, no internet required.

### Key Packages

| Package | Role |
|---|---|
| `artifacts/ppro` | React + Vite frontend (pedigree canvas, dashboard, patients, profiles) |
| `lib/api-client-react` | Unified adapter + React Query hooks + direct API functions |
| `lib/browser-backend` | sql.js WASM SQLite, IndexedDB persistence, Web Crypto key management, TypeScript port of Rust commands |
| `lib/crypto` | Shared Ed25519, SHA-256, AES-GCM, libsodium sealed-box primitives |
| `lib/db` | Drizzle schemas + migrations (Postgres OR SQLite depending on `DATABASE_URL`) |

### Where to find things

Keep files at 300 lines or less and functions at 50 lines or less. Each symbol has one import path: do not add re-export files for old paths. A component that grows gets a sibling folder (for example `ShareModal.tsx` and `share/`).

`artifacts/ppro/src/`

| Path | What is there |
|---|---|
| `pages/` | One file per route, with a folder of the same name for its parts |
| `components/` | Shared UI: `ui/` (shadcn), `shared/`, `share/` (share dialog), `recovery/` (database recovery screen), `steps/` and `import-actions/` (import) |
| `features/pedigree-editor/canvas/` | Drawing: person shapes, connector lines, crossing bridges, family geometry shared with the exporters |
| `features/pedigree-editor/canvas-body/` | The parts `PedigreeCanvasBody.tsx` is built from |
| `features/pedigree-editor/hooks/` | Pointer, touch, drag, selection and mutation hooks |
| `features/pedigree-editor/context/` | Editor provider, reducer, saving and versions |
| `features/pedigree-editor/utils/` | Pure editing logic (no React): placing relatives, couple and parent links, parsing saved canvases, templates |
| `features/pedigree-editor/toolbar/`, `panels/`, `overlay/`, `modals/` | Ribbon groups, side panels, floating UI, dialogs |
| `hooks/` | App-wide hooks, including keyboard shortcuts (`pedigree-keyboard-shortcuts.ts` is the table of rules) |
| `lib/layout-*.ts`, `auto-layout.ts`, `crossing-*.ts` | Layout engine (see its section below) |
| `lib/risk-*.ts`, `kinship.ts`, `inbreeding.ts` | Genetic risk calculations |
| `lib/import-*.ts` | Reading PED, CSV and HaploPainter files |
| `lib/validate-*.ts` | Pedigree validation rules |
| `lib/exporters/` | SVG, PDF, PowerPoint, data and clinical report export |
| `test/` | All unit and component tests; `test/performance/` (next to `src/`) holds the benchmarks |

`lib/browser-backend/src/` (browser mode only; `index.ts` is the only public entry)

| Path | What is there |
|---|---|
| `commands/` | One file per command group, mirroring the Rust commands; `commands/sharing/` for share links and the relay |
| `db/` | Opening, saving, migrating and recovering the sql.js database |
| `crypto-store/` | Database, profile and draft keys in IndexedDB |
| `key-rotation.ts` | Changing the database key |

`lib/api-client-react/src/`: `adapter.ts` (mode detection and command map), `backend-client/` (direct calls), `hooks/` (React Query).

`artifacts/ppro/src-tauri/src/` (desktop mode only)

| Path | What is there |
|---|---|
| `commands/` | Tauri command handlers; `ipc_handler.rs` is the list of registered commands |
| `db/` | Opening, keys, migrations, backup, restore, rotation and erase. It must not import from `commands/` |
| `records.rs`, `ppro_format.rs`, `path_guard.rs` | Shapes and checks shared by both layers |
| `import_native*`, `export*`, `share_*`, `relay.rs` | File import and export, sharing |
| `key_file.rs`, `profile_*.rs`, `signatures.rs`, `versions*` | Keys, signing and version history |

### Mode Detection

`detectApiMode()` checks `window.__TAURI__`. If present, it uses Tauri IPC (`invoke`). Otherwise, it lazy-loads `@workspace/browser-backend` and routes to sql.js commands.

## Build Instructions

### Prerequisites
- Node.js + pnpm
- Rust toolchain (for Tauri desktop builds only)

### Install
```bash
pnpm install
```

### Typecheck
```bash
pnpm run typecheck
```

### Build Libraries
```bash
pnpm -r --if-present run build
```

### Build Frontend (Browser Mode)
```bash
pnpm --filter @workspace/ppro run build
```

### Build Tauri Desktop
```bash
cd artifacts/ppro
pnpm tauri build
```

Desktop encryption uses pinned SQLite3 Multiple Ciphers 2.7.1 source, compiled statically with the platform C compiler. Perl and OpenSSL are not required. Tauri build/dev hooks run `scripts/build-native-database.mjs` automatically. Before direct Cargo commands, run that script from the repository root. Run `pnpm test:native` for encryption tests. `.cargo/config.toml` forces the prepared library instead of system SQLite. Keep `cipher=sqlcipher` and `legacy=4` before applying raw keys.

## Security Model

### Encryption at Rest (Browser Mode)
- Database blob is encrypted with AES-256-GCM before writing to IndexedDB.
- The DB encryption key is itself wrapped with a second AES key before storage in IndexedDB (no-passphrase case).
- Users may optionally set a passphrase; the key is then derived via PBKDF2-HMAC-SHA512 (256k iterations).

### Profile Keys
- **Desktop**: Stored in the OS Keychain via Rust `keyring` crate.
- **Browser**: Generated via `@workspace/crypto` (`@noble/ed25519`) and stored in IndexedDB via `idb-keyval`, NOT in `localStorage`.
- Never store private key material in `localStorage` — it is plaintext and XSS-vulnerable.

### Sharing Encryption & Zero-Knowledge Relay
- Browser and desktop sharing uses hybrid encryption (`encryptForRecipient` from `@workspace/crypto`):
  - Ephemeral Ed25519 keypair + AES-GCM envelope.
  - Recipient decrypts with their stored private key via `decryptFromSender`.
- The optional Cloudflare Worker relay in `services/relay/` receives only end-to-end encrypted ciphertext blobs and wrapped keys. It has zero knowledge of plaintext PHI. Self-hostable via `VITE_RELAY_URL`.

### Data Privacy & Backups
- No server. No cloud sync. All data stays on the local device (filesystem or browser IndexedDB).
- WebRTC LAN sharing is direct peer-to-peer; no signaling server, no data leaves the local network.
- Browser backups use `ppro-encrypted-backup-v2` with PBKDF2 parameters embedded for cross-device portability.

## Layout Engine (`artifacts/ppro/src/lib/layout-*.ts`, `auto-layout.ts`, `crossing-*.ts`)

The pedigree auto-layout / collision engine. Touching it requires preserving the performance and correctness constraints below.

### Module map
Each file is under 300 lines and every function is under 50 lines with complexity 10 or less. "Per-edit" means the file is on the hot path listed under the constraints. "Import/arrange" means it runs only in `computeAutoLayout`.

| File | Owns | Path |
|---|---|---|
| `layout-engine.ts` | Per-edit entry points (re-exports), `resolveAndRecenter` | Per-edit |
| `layout-collisions.ts` | `resolveAllCollisions`: row sweeps until stable, grid snap, bounds finish | Per-edit |
| `layout-row-solver.ts` | `solveRow`: packs one row's couples and twins, merges overlapping groups | Per-edit |
| `layout-family-centering.ts` | `recenterAllFamilies`: centres parents over their children, row by row | Per-edit |
| `layout-families.ts` | Family helpers: `familiesOf`, `childRowsOf`, `isFamilyOnRow` | Per-edit |
| `layout-recenter-parents.ts` | `recenterParents`: shifts parents over their children, couple spacing | Per-edit |
| `layout-parent-targets.ts` | Target x for parents, given their children and couples | Per-edit |
| `layout-recenter-children.ts` | `recenterAllChildren`: bottom-up pass moving child subtrees | Per-edit |
| `layout-sibling-spacing.ts` | `evenOutSiblingSpacing` | Per-edit |
| `layout-partner-order.ts` | `swapCouplePartners` | Per-edit |
| `layout-inversion.ts` | `evaluateCostAwareInversion`: decides whether spouses swap sides | Per-edit |
| `layout-insert.ts` | `insertNodeWithCollisionResolution` | Per-edit |
| `layout-shift-claims.ts` | `collectShiftClaims`: which descendants move with a row's shift | Per-edit |
| `layout-subtree.ts` | `collectSubtree`, `descendantsOf`, `anchoredSubtree` | Per-edit |
| `layout-couple-gaps.ts` | `getCoupleGaps`: the spacing of each couple | Per-edit |
| `layout-rows.ts` | Row keys, row tolerance, row budget | Per-edit |
| `layout-bounds.ts` | Document-bounds checks and the pinned-conflict error | Per-edit |
| `layout-top-edge.ts` | `liftMovableToTop`: moves unpinned people onto the top edge | Per-edit |
| `layout-quality.ts` | `evaluateLayoutQuality`: layout metrics, used by tests | Neither |
| `layout-kinks.ts` | `optimizeKinks`: straightens family lines | Per-edit |
| `layout-shared.ts` | `EPSILON`, `buildAdjacency`, `sanitizeNodes`, `buildNodeMap`, `isFixedNode`, `groupFamiliesByParents` | Both |
| `layout-cache.ts` | LRU cache of arrange results | Import/arrange |
| `auto-layout.ts` | `computeAutoLayout`, `computeAutoLayoutChecked` | Import/arrange |
| `layout-arrange-setup.ts`, `layout-arrange-context.ts` | Setup and shared context for an arrange call | Import/arrange |
| `layout-arrange-groups.ts`, `layout-arrange-founders.ts` | Grouping people into families and founders | Import/arrange |
| `layout-arrange-order.ts`, `layout-arrange-place.ts`, `layout-arrange-finish.ts` | Ordering, placing and finishing unpinned people | Import/arrange |
| `layout-generations.ts`, `layout-generation-settle.ts` | Generation assignment, then spouse alignment, child-below-parent and compaction | Import/arrange |
| `layout-barycenter.ts` | `applyBarycenterHeuristic`: orders each generation by its relatives | Import/arrange |
| `crossing-minimization.ts`, `crossing-count.ts`, `crossing-initial-order.ts` | Crossing minimisation and its counting | Both |

Tests for these files include `src/test/layout-engine.test.ts` and `src/test/layout-graph-reuse.test.ts`.

### No-Performance-Regression Constraints (recalibrated)
The engine has two distinct runtime paths with different bars:

- **Per-edit hot path** (invoked on every add/move/sibling/drag action): `resolveAllCollisions`, `recenterAllFamilies`, `recenterAllChildren`, `recenterParents`, `evenOutSiblingSpacing`, `swapCouplePartners`, `insertNodeWithCollisionResolution`, `resolveAndRecenter`. → **strict** bar.
- **Import / explicit-arrange path** (sole non-test caller is `import-pedigree.ts:164`): `computeAutoLayout`. → **generous** bar (correctness-first).

Apply to changes:

- **C1 — no new work per-collision:** inside `resolveAllCollisions`'s collision loop only O(1) lookups; any O(E) graph build runs once at function entry, not per cascade nor per collision.
- **C2 — no new O(N²) per cascade:** per-cascade refreshes stay O(breadth·log breadth) (e.g. the `rowMap` rebuild) or better; pair detection uses sweep-line O(N log N).
- **C3 — no asymptotic regression on the per-edit path; constant-factor ≤~1.5× baseline acceptable when correctness requires.** Correctness outranks constant-factor perf in this clinical editor. The import path is correctness-first (asymptotic regression undesirable but acceptable if it removes a defect).
- **C4 — fixture-backed benchmark:** assert a 100-node synthetic row + `test/fixtures/large-pedigree.json` + a wide single-generation row are all ≤~1.5× current baseline wall-clock after changes; report split by path.
- **C5 — call-site partition:** fixes annotating per-edit functions carry the strict bar (C1–C3); fixes annotating import/arrange carry the generous bar.

### Invariants the engine must keep
- Couples are rigid units: `collectSubtree` glues couple partners so they shift together, and the resolver never changes a couple's gap while resolving collisions.
- Couple gap (`getCoupleGaps`): a couple snaps to the configured couple spacing (`coupleSpacing`, which defaults to the call's `nodeGap`). It keeps its input spread only when either partner is fixed (pinned or excluded), or when both partners have parents in the pedigree and nobody else in their row sits between them. Callers must pass `cfg.coupleSpacing` through.
- Descendant shifts (`collectShiftClaims` and the code after it): a person moves with a row's shift only when every parent moved by the same amount, so a child is never pulled away from a parent that stayed put. A couple moves as one unit or not at all.
- Generation-indexed rows: when the caller has `genOf` (the `computeAutoLayout` path), `resolveAllCollisions` must receive it as the `genIndexOf` param so generations are grouped by index, not by Y-snapping (which broke anchor-based non-multiple-of-120 Ys).
- Termination: sweep loops stop when a sweep changes nothing or a position signature repeats (signature quantised at `EPSILON`). The `N×4` sweep cap is only a last-resort guard. The family re-centring loop is capped at `max(15, 3·√N)` passes.
- Epsilon unity: every position comparison uses the single shared `EPSILON` (`0.05`) from `layout-shared.ts`. Do not add local tolerances such as `0.01`.
- One relationship map per call: `resolveAndRecenter` and `computeAutoLayoutChecked` build the adjacency map once and pass it down through the optional trailing `adjacency` parameter (collision resolver, re-centring passes, sibling spacing, kink optimiser, crossing minimiser, `swapCouplePartners`). Never rebuild it inside a loop (C1). `src/test/layout-graph-reuse.test.ts` asserts one build per call.
- Bounds: the left and top edges are the call's own `genGrid`. Unpinned people are never moved left of it. When a document size is set, unpinned people above the top edge are moved down so the highest one sits on the top edge, keeping rows and spacing. Pinned and excluded people above the top edge are never moved: they are reported as `document_bounds_exceeded`, and only those people are named. The right and bottom edges come from `CanvasConfig.documentBounds` (`DocumentBounds {maxX, maxY}`). They are checked, not clamped: the checked entry points return `{ ok: false, reason: "document_bounds_exceeded", nodeIds }`. A pinned conflict (`"pinned_conflict"`) takes precedence, and pinned people are never moved to make room. The reducer stores the reason and the people named, and the notice names them and says what to do. Import falls back to the unarranged positions with a warning. `canvasWidth` is now only an optional centring and clamp hint for `computeAutoLayout` callers.

### Unsupported topology handling
Biologically/socially unsupported unions (incest: uncle-niece / avuncular, grandparent-grandchild, sibling-cross, etc.) are **rejected at the data gate**, not handled by layout logic:

- `validatePedigree` flags them as `incest_union` (error) via ancestor-BFS in the same pass as `sibling_marriage`. Cousin unions are supported and deliberately NOT flagged.
- `autoDetectConsanguinity` may relabel such a union to `consanguinity`, but the validator's `incest_union` error still applies — import must drop error-flagged edges before layout.
- The layout engine itself must still **degrade gracefully** (not crash/inflate unboundedly) if unsupported data slips in: the generation-assignment fixpoint has a divergence guard + bounded cap, so an avuncular pedigree renders as a small degraded tree rather than ~50 phantom rows. This is a defensive fallback only; the validator is the real gate.

### When modifying the engine
- Re-run `pnpm --filter @workspace/ppro run test` (the `layout-engine.test.ts` guards encode the regression net, incl. the `remediation regression guards` describe block) and `pnpm run typecheck` before considering a change done.
- Do not reintroduce per-collision `currentNodes.map(n => ({...n}))` clones (use the owned-clone in-place pattern) — that was the 50+-node overlap root cause (A1).
- Do not key rows by `Math.round(y/GEN_GRID)*GEN_GRID` inside `resolveAllCollisions` when `genIndexOf` is available — use the generation index.

## Testing

```bash
# Unit tests (browser backend + canvas logic)
pnpm --filter @workspace/ppro run test
```

## Important Rules

- **Never reintroduce centralized backend server code** (e.g. `artifacts/api-server/`). The project is serverless and local-first. The Cloudflare Worker in `services/relay/` is a stateless zero-knowledge relay for ciphertext-only transit.
- **Never use `localStorage` for key material.** Always use `storeProfilePrivateKey` / `getProfilePrivateKey` from `lib/browser-backend/src/crypto-store/profile-keys.ts` (browser) or OS Keychain (desktop).
- **Do not add `/api` proxies to Vite config.** The project is serverless.
- Keep `lib/db/src/index.ts` top-level await pattern for conditional Postgres/SQLite loading, but verify bundler compatibility before changing.

### Destructive git operations require explicit approval

The agent MUST pause and request explicit confirmation from the user before performing ANY history-rewriting operation, including:

- `git rebase -i` (reword, edit, squash, fixup, drop, reorder)
- `git rebase --onto` (any form)
- `git commit --amend` on any commit that has been pushed or is not the local HEAD
- `git reset --hard` to an older commit
- `git filter-branch` / `git filter-repo`
- `git push --force` or `git push --force-with-lease` to any branch
- Renaming, editing, or deleting any commit, tag, or branch
- `git reflog expire --expire=now` (would destroy the only recovery path)

The warning the agent provides MUST include:

1. Which specific SHAs will change (the commit and every descendant).
2. Which external references will break — PRs, branch protection rules, CI pipelines pinned to a SHA, issue links, mirrors (`gitsafe-backup` included), third-party forks.
3. That the operation is **irreversible** without a reflog or reflog backup.
4. Whether the working terminal is UTF-8-clean (`chcp 65001` on Windows) to avoid character-encoding corruption like the `???` substitution that occurred on the `Initial commit` reword of 6d4e1e6.

**Wait for an explicit "yes" before executing.** "Sure" or "go ahead" without a clear yes is not consent. If the user says "do whatever you think is best" or is ambiguous, ask for clarification rather than proceeding.

**Exception:** trivial local-only operations where nothing is pushed yet (e.g., rewriting a commit that has never left the local clone and no other branch contains it) may proceed with a single line of disclosure in the response, but should still flag the cascade risk.

### Dual-Build Parity Rule (HARD)

Every feature, bug fix, or code change in `artifacts/ppro/src/` or `lib/` MUST be implemented and verified for **both Browser standalone mode** and **Tauri desktop mode**. Agents must never assume `window.__TAURI__` presence or absence.

- **If a feature relies on a browser-only API** (e.g., WebRTC, `CompressionStream`, DOM `getBBox`, `<a target="_blank">`), it MUST have a Tauri-compatible fallback (e.g., Rust command, `@tauri-apps/plugin-shell`, native dialog, inline modal rendering).
- **If a feature relies on a Tauri-only API** (e.g., filesystem, OS keychain, `tauri::api::dialog`), it MUST have a browser-compatible fallback (e.g., IndexedDB, Web Crypto, `<input type="file">`).
- **When modifying `lib/api-client-react/src/adapter.ts` or adding a new `apiCall()` command:** you MUST update BOTH backends:
  - Browser: a file in `lib/browser-backend/src/commands/`, exported from `lib/browser-backend/src/index.ts`
  - Tauri: a file in `artifacts/ppro/src-tauri/src/commands/`, registered in `src-tauri/src/ipc_handler.rs`
  - AND add the command name to `BrowserCommandName` / `CommandMap` in `adapter.ts`.
- **When modifying export, share, or any file-I/O logic:** you MUST handle both the browser Blob/download path AND the Tauri native file-save path (via `tauri-apps/plugin-fs` or `tauri-apps/plugin-dialog`).
- **Never add a command to one backend without adding it (or a meaningful fallback/error) to the other.**
- **Test assumption:** if you cannot test Tauri locally, you MUST at minimum audit the Rust command surface in `src-tauri/src/commands/` for the equivalent command and document the fallback in a code comment.

## Development Server

```bash
# Start frontend (browser mode)
pnpm --filter @workspace/ppro run dev
# → http://localhost:4173

# Start frontend in background (Windows PowerShell)
cmd /c "start /b pnpm --filter @workspace/ppro run dev"
```

**Port conflicts:** Kill existing process on 4173 before starting:
```powershell
Get-NetTCPConnection -LocalPort 4173 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

**esbuild / Vite on Windows:** `pnpm-workspace.yaml` used to override every
`esbuild>@esbuild/*` platform package to `-`, which deleted the host binary
(`@esbuild/win32-x64`) that the pinned `esbuild@0.27.3` needs. A hand-added
`@esbuild/win32-x64@^0.28.2` dependency then produced
`Host version "0.27.3" does not match binary version "0.28.2"`, so `vite` and
`vitest` failed only on Windows (Linux CI passed). Both are gone: the platform
strips are removed and the mismatched dependency is deleted, so `pnpm install`
now provides the matching binary and no `ESBUILD_BINARY_PATH` workaround is
needed.

## Browser Testing with Integrated Browser MCP

The `integrated-browser-mcp` extension (by thimo) exposes VS Code's embedded browser via HTTP API on `localhost:3788` and MCP stdio. It shares your session cookies, localhost access, and DevTools.

### Key endpoints
```bash
# Check status
Invoke-WebRequest -Uri "http://127.0.0.1:3788/status" -UseBasicParsing

# Navigate
Invoke-WebRequest -Uri "http://127.0.0.1:3788/navigate" -Method POST -Body '{"url":"http://localhost:4173"}' -ContentType "application/json" -UseBasicParsing

# Screenshot (returns base64 PNG in data field)
Invoke-WebRequest -Uri "http://127.0.0.1:3788/screenshot?fullPage=true&waitMs=2000" -UseBasicParsing

# Evaluate JS
Invoke-WebRequest -Uri "http://127.0.0.1:3788/eval" -Method POST -Body '{"expression":"document.title"}' -ContentType "application/json" -UseBasicParsing

# Console output
Invoke-WebRequest -Uri "http://127.0.0.1:3788/console?limit=20" -UseBasicParsing
```

### Testing workflow
1. Start dev server: `pnpm --filter @workspace/ppro run dev`
2. Navigate browser: `POST /navigate {"url":"http://localhost:4173"}`
3. Take screenshot: `GET /screenshot?waitMs=2000`
4. Check console: `GET /console`
5. Evaluate interactively: `POST /eval {"expression":"..."}`

## CI / Release (GitHub Actions)

### Workflow: `.github/workflows/build.yml`

The `Build & Release` workflow triggers on pushes to `main` (typecheck + test + deploy-web) and on `v*` tags (full build + release).

**Tag-triggered builds** produce artifacts for all three platforms:
- **Windows**: `windows-latest` runner, compiles SQLite3 Multiple Ciphers with MSVC (no Perl), produces `.exe` (NSIS) + `.msi`
- **macOS**: `macos-latest` runner, builds universal (`aarch64-apple-darwin` + `x86_64-apple-darwin`), produces `.dmg`
- **Linux**: `ubuntu-latest` runner, installs `libwebkit2gtk-4.1-dev` etc., produces `.AppImage` + `.deb` + `.rpm`

**Release workflow:**
1. Push a `v*` tag → triggers CI
2. `tauri-apps/tauri-action@v0` builds + creates/updates a GitHub Release
3. Caution: re-pushing the same tag creates a **new draft release** each time. Clean up duplicate drafts with `gh api` (see below).

**Cleaning up duplicate draft releases:**
```powershell
gh api "repos/Huthaifa-HajAhmad/Pedigree-PRO/releases" | ConvertFrom-Json |
  Where-Object { $_.tag_name -eq 'v1.2.2' -and $_.draft -eq $true } |
  ForEach-Object { gh api -X DELETE "repos/Huthaifa-HajAhmad/Pedigree-PRO/releases/$($_.id)" }
```

**Retriggering a tag build:**
```powershell
git push origin --delete v1.2.2
git tag -d v1.2.2
git tag v1.2.2
git push origin v1.2.2
```

**Historical learnings from v1.2.2 CI debugging (encryption build superseded by SQLite3 Multiple Ciphers):**
- `choco install openssl` on GitHub Windows runners installs to inconsistent paths (`C:\Program Files\OpenSSL-Win64` vs `C:\OpenSSL-Win64`), and the lib structure (`lib/VC/x64/MD/`) doesn't match what `openssl-sys` expects by default. **Do not use this approach.**
- The former `bundled-sqlcipher-vendored-openssl` feature compiled OpenSSL from source and linked statically. Current builds use SQLite3 Multiple Ciphers instead.
- Strawberry Perl was required on Windows for the former vendored OpenSSL build (used by `openssl-sys`'s `Makefile`-based build process).
- Tauri v2 auto-merges `tauri.{platform}.conf.json` files (e.g., `tauri.windows.conf.json`). If you create one, it will be deep-merged into `tauri.conf.json` at build time. With vendored openssl, no platform-specific config is needed.
- PowerShell heredocs (`<<'EOF'`) don't work with `gh release edit --notes-file`. Write to a temp file and use `--notes-file path/to/file.md` instead.
- `gh release edit --notes` (inline) truncates multi-line content in PowerShell. Always use `--notes-file`.
- Unsigned Windows builds will trigger SmartScreen warnings; unsigned macOS builds trigger Gatekeeper. Users bypass via "Run anyway" or right-click → Open.

## Future Work

### Completed (May 2026)

**L23 — Enable `noUnusedLocals` in tsconfig.base.json:** ✅ Complete. All 17 unused imports across 9 files were removed. Flag enabled permanently in `tsconfig.base.json:11`.

**L8 — Thumbnail virtualization for 50+ versions:** ✅ Complete. `VersionTimeline.tsx` now uses `@tanstack/react-virtual` `useVirtualizer` with horizontal layout, 120px estimate size, `useRef` scroll container.

**Accessibility testing infrastructure:** ✅ Complete. `vitest` + `axe-core` with 45 a11y tests across 3 test files covering all 6 themes, buttons, forms, search inputs, and dialogs. `eslint-plugin-jsx-a11y` with 18 active rules in `eslint.config.mjs`. 10 unlabeled inputs fixed with `aria-label` and `<label htmlFor>`.

**`noImplicitOverride: true`:** ✅ Complete. Enabled in `tsconfig.base.json:9`. `override` keyword added to `componentDidCatch` and `render` in `ErrorBoundary.tsx` and `PedigreeCanvasErrorBoundary.tsx`.

**Self-hosted fonts (HIPAA privacy):** ✅ Complete. Google Fonts CDN links removed from `index.html`. Replaced with bundled `@fontsource/inter` (300/400/500/600/700+italic) and `@fontsource/jetbrains-mono` (400/500) via CSS imports in `index.css`.

**6 easy `any` types replaced:** ✅ Complete. `lib/browser-backend/src/db.ts` — `sql.js Database` type. `lib/db/src/sqlite-adapter.ts` — `BetterSQLite3`, `BetterSQLite3Database`, `declare require()` helper.

**Playwright smoke tests:** ✅ Complete. `playwright.config.ts` targeting `localhost:4173`. The browser tests are in `test/e2e/`.

**Crypto test fixes:** ✅ Complete. Fixed Ed25519 typo (`kp.secretKey` → `kp.privateKey`). Fixed PBKDF2 determinism test (now passes salt to second call).

### Code Review Fixes (May 2026)

All 20 items from the `.kilo/plans/1778972218810-hidden-rocket.md` code review plan have been implemented:

**Critical ✅:** backup_database stack overflow (chunked), WebRTC stale closure, silent data loss on decryption<br>
**High ✅:** saveDb mutex, initDb coalescing, localStorage draft debounce, auto-save timestamp comparison<br>
**Medium ✅:** relay_receive GET→POST, share_token validation, error sanitization, CommandMap type, ShareModal encryption messaging, LanShare plaintext confirmation, PII in console.error, initialSyncDoneRef reset<br>
**Low ✅:** type="button" (10 buttons), aria-label accessibility, React.StrictMode, refetchOnWindowFocus disabled, edges.length dependency, draft path consolidation, HKDF recommendation

### Completed (July 2026)

**Layout Engine Remediation & Optimization:** ✅ Complete.
- **Topological Generation Assignment (L1)**: Rewrote assignment to construct couple-components, build Directed Acyclic Graphs, and apply Kahn's topological sort with longest-path layering, completely replacing the iterative fixpoint.
- **Order-Independent Subtree Traversal (L2)**: Refactored `collectSubtree` to use pre-calculated node descendants, making the spouse married-in check completely deterministic and order-independent.
- **Math & Spacing Improvements (M2, O1, N1, D3)**: Corrected group centering math to be symmetric, validated that parents reside on the same row, parameterized twin spacing gaps via config, and replaced hardcoded canvas center reference with dynamic center config.
- **Batched Collision Sweep & Oscillation Loops (S3, L3, A2)**: Batched parent recentering shifts across all generation rows to run collision resolution once per safety loop (reducing sweeps from $O(G \times I)$ to $O(I)$), scaled loop safety limits dynamically based on pedigree size, and made the top-down child recentering pass conditional.
- **$O(1)$ BFS Queue (S5)**: Replaced `queue.shift()` inside the founder BFS loop with a head-pointer loop to avoid $O(N)$ array shifts.
- **Subtree-Aware Sibling Spacing (L4)**: Enabled spacing engine to shift siblings with spouses/children rigidly together using dry-run verification to ensure zero collisions.
- **Type Safety (D2)**: Refactored layout algorithm signatures to use generic types and a simplified `EdgeSubset` interface, removing all `as any` type assertions.
- **Layout Caching**: Implemented a 1,000-entry LRU eviction cache with opt-out settings and cache reset safety.

### Remaining Deferred Items

**TS2 — Enable additional strict TS flags** (`noUncheckedIndexedAccess` is already on in `tsconfig.base.json`):
- `exactOptionalPropertyTypes` — complex, breaks optional prop patterns
- `noPropertyAccessFromIndexSignature` — may break Drizzle ORM usage patterns

**T4 — Expand Playwright E2E coverage:**
Minimal smoke tests in place. Consider: canvas interaction tests, import/export flow, sharing flow, version history interaction.

**P5 — web-vitals monitoring:** Not yet installed. Blocked on CI/CD monitoring infrastructure.

**RB23 — Directory/package rename:**
`artifacts/ppro/` and `@workspace/ppro` remain as internal names. Cascading changes across monorepo (tsconfig references, workspace filter commands, import paths). Defer to dedicated rename pass.

### Development Workflow

**Testing cycle:**
1. Make changes → run `pnpm --filter @workspace/ppro run dev` → test in browser at `http://localhost:4173`
2. Iterate until user approves the fix/feature
3. Only then: typecheck → commit → push

**Tauri builds:**
- Do NOT build Tauri after every change
- Build Tauri (`pnpm tauri build`) only after **significant changes** and **explicit user approval**
- The user must test and approve before any release

**Releases:**
- Do NOT auto-create or update GitHub releases
- Wait for explicit user request to release

### Known Workarounds

**preinstall.js failure:** `pnpm install` fails because `scripts/preinstall.js` checks `npm_config_user_agent` and exits with code 1 for non-pnpm managers. Workaround:
```bash
pnpm install --ignore-scripts
```
Then build libs before typechecking:
```bash
pnpm --filter @workspace/api-client-react exec tsc --build
```

**TS6305 warnings:** "Output file has not been built from source" — pre-existing. Resolve by building lib packages first via `tsc --build`.

### Known Issues (Open)

**T1 — Pinch zoom on trackpad (Tauri desktop, Windows):** ✅ Fixed.

Root cause: `SetIsPinchZoomEnabled(false)` told WebView2 to consume pinch gestures entirely, preventing them from reaching web content as Ctrl+wheel events. Fix: removed `SetIsPinchZoomEnabled(false)`, kept `SetIsZoomControlEnabled(false)` (disables Ctrl+scroll page zoom only). The existing document-level `{ passive: false }` wheel listener with `e.preventDefault()` blocks browser page zoom while the `handleWheel` Ctrl+wheel path handles canvas zoom. Removed `windows-core` direct dependency (remains as transitive dep of `webview2-com`).

Prior approaches attempted (all failed):
- `SetIsPinchZoomEnabled(false)` + `SetIsZoomControlEnabled(false)` via `ICoreWebView2Settings5` — **this was the problem**
- `SetGestureConfig(hwnd, GID_ZOOM, dwBlock: GC_ZOOM)` Win32 API — blocked gesture events entirely
- `ZoomFactorChangedEventHandler` reactive reset — event consumption issues
- CSS `touch-action: none` and inline JS gesture prevention — no effect on Windows
- `--disable-pinch-to-zoom` Chromium flag — invalid/unsupported
- Document-level `wheel` handler + increased zoom sensitivity — handler never received events
- Rewrote `use-canvas-touch.ts` from Touch Events to Pointer Events — only handles touchscreen

## Migration Notes

- `lib/api-spec/` and `lib/api-zod/` were deleted. No OpenAPI or Zod generation remains.
- `pnpm-workspace.yaml` no longer includes `services/*`.
- The `mockup-sandbox` artifact was deleted.
- `canvas-theme.ts` was deleted (May 2026) — use `"hsl(var(--primary))"` directly instead of importing `CANVAS_PRIMARY`.
- `useVersionManagement.ts` was deleted (dead code, never referenced).
- All `.hpcl` references rebranded to `.ppro` across source files (Rust, TypeScript, docs). Internal draft key prefixes (`haplopainter_draft_*`) retained as they are localStorage keys, not user-facing.
- `tauri.windows.conf.json` was deleted (June 2026) — no longer needed because `bundled-sqlcipher-vendored-openssl` links OpenSSL statically instead of bundling DLLs.
- `bundled-sqlcipher` was replaced with `bundled-sqlcipher-vendored-openssl` in `artifacts/ppro/src-tauri/Cargo.toml`. That historical configuration compiled OpenSSL from source during `cargo build`, requiring Perl on Windows. Current builds use SQLite3 Multiple Ciphers without OpenSSL or Perl. The benefit: no external DLLs to distribute, no fragile PATH detection on CI.

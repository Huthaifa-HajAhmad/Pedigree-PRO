# Pedigree PRO — Agent Guide

Zero-server, local-first clinical pedigree editor running identically in **Tauri desktop** (Rust + static SQLite3 Multiple Ciphers 2.7.1) and **Browser standalone** (`sql.js` WASM + AES-256-GCM IndexedDB + Web Crypto API). Frontend UI imports strictly from `@workspace/api-client-react`, which routes `apiCall()` via a single typed `IpcContract` (`lib/api-client-react/src/ipc-contract.ts`).

## Workspace Packages

| Path                   | Role                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| `artifacts/ppro`       | React 19 + Vite frontend, canvas/layout engine, Tauri Rust host (`src-tauri/`)                                 |
| `lib/api-client-react` | `IpcContract`, unified `adapter.ts`, typed wrappers (`backend-client.ts`), React Query hooks                   |
| `lib/browser-backend`  | `sql.js` WASM backend, Web Crypto key store, generated SQL migrations (`migrations.generated.ts`), Zod schemas |
| `lib/crypto`           | Shared `@noble/ed25519` signing, SHA-256, AES-GCM, sealed-box primitives                                       |
| `lib/db/migrations`    | Canonical SQLite migrations (`001`–`008*.sql`), synced to browser via `scripts/sync-migrations.mjs`            |
| `services/relay`       | Stateless Cloudflare Workers zero-knowledge ciphertext relay                                                   |

## Build & Verification Commands

- Install cleanly: `pnpm install --ignore-scripts` (never bypass `pnpm-workspace.yaml` `minimumReleaseAge: 1440`; no `"packageManager"` field in root `package.json`).
- Sync SQL migrations after editing `lib/db/migrations/*.sql`: `pnpm run sync:migrations` (verify with `pnpm run check:migrations`).
- Fast gates: `pnpm run typecheck`, `pnpm run lint`, `pnpm run format:check`, `pnpm run check:deadcode`, `pnpm run check:tauri-commands`.
- Unit tests (parallel Vitest): `pnpm run test` (build `lib/*` first if dist outputs are stale: `pnpm --filter @workspace/browser-backend run build`).
- Native Rust encryption & desktop checks (run `node scripts/build-native-database.mjs` before direct Cargo if native static lib is not yet built): `pnpm run test:native` and `pnpm run check:rust`.
- Relay worker dry-run build: `pnpm --filter @workspace/relay exec wrangler deploy --dry-run --outdir dist`.
- Dev / E2E preview (`127.0.0.1:4173`): `pnpm --filter @workspace/ppro run dev`; build with `VITE_E2E=1` before running `pnpm --filter @workspace/ppro run test:e2e`.
- Do NOT run `pnpm tauri build` or create/edit GitHub releases without explicit user approval.

## Dual-Build 3-Way Parity Rule (HARD)

- Every IPC command must maintain exact 3-way set equality across:
  1. `IpcContract` & `IPC_COMMAND_NAMES` (`lib/api-client-react/src/ipc-contract.ts`)
  2. `@workspace/browser-backend` exports (`lib/browser-backend/src/commands/*` -> `src/index.ts`)
  3. Rust `tauri::generate_handler![]` (`artifacts/ppro/src-tauri/src/lib.rs`) with `#[tauri::command(rename_all = "snake_case")]`.
- Partial updates (`update_patient`, `update_pedigree`) preserve omitted columns (`Option<Option<T>>` with `deserialize_double_option` in Rust; shallow merge filtering `undefined` in browser).
- Code in `artifacts/ppro/src/` (outside `src/test/`) MUST route IPC/storage through `@workspace/api-client-react` and `@/lib/safe-local-storage` (never direct `@tauri-apps/api/core`, `@workspace/browser-backend`, or raw `localStorage`).

## Security & Provenance Model

- Never reintroduce centralized REST servers or Vite `/api` proxies. Never store key material or plaintext PHI in `localStorage`.
- `window.apiClient` is strictly gated behind `import.meta.env.DEV || import.meta.env.VITE_E2E === "1"`; dev/preview bind `127.0.0.1` with `fs.strict: true`.
- Keep desktop SQLite configuration at `cipher=sqlcipher` and `legacy=4` before raw key application.
- `.ppro` import must verify `canvas_hash` candidates and Ed25519 signatures against raw payload bytes _before_ schema normalization or UI edge normalization (`toDomainEdge`).
- Never emit string PHI (`label`, `notes`, names, DOBs, HPO terms, variants) into console logs, error boundaries, or `diagnostics.ts` ring-buffer metrics.

## Layout Engine (`artifacts/ppro/src/lib/layout-engine.ts`, `crossing-minimization.ts` & `auto-layout.ts`)

- **C1–C5 Partition:** Per-edit hot path (`resolveAllCollisions`, `recenterAllFamilies`, `recenterAllChildren`, `recenterParents`, `evenOutSiblingSpacing`, `swapCouplePartners`, `insertNodeWithCollisionResolution`, `resolveAndRecenter`, `minimizeCrossingsWithMeta`) keeps O(1) collision/crossing-loop lookups, O(R) stack-based 1D VPSC merges, O(N log N) sweep-line detection, owned-clone updates, whole-graph signature caching (`layout-cache.ts`), and `CanvasRoutingIndex` (`buildCanvasRoutingIndex` in `canvasUtils.ts`) single-pass SVG bridge routing. Dev/test DbC invariant checks run only at exit boundaries, never inside inner loops.
- Keep couples rigid (`NODE_GAP`), pass `genIndexOf` into `resolveAllCollisions`, quantize convergence oscillation hashes at `EPSILON` (`0.05`), and keep `N*4` blow-up guards as last-resort fallbacks only.
- Preserve `CanvasConfigContext` reference stability (e.g. shared empty config constants) and per-node handler memoization in `PedigreeCanvasBody.tsx`, keep reducer edge arrays reference-stable when drag frames do not change couple inversion or consanguinity, and share a single `KinshipEvaluator` (`createKinshipEvaluator`) for multi-member AR risk calculations.
- Unsupported incestuous unions (`sibling_marriage`, `incest_union` via ancestor BFS) are rejected in `validate-pedigree.ts` and dropped before layout in `import-pedigree.ts` (surfaced via `droppedSummary`); layout degrades boundedly if malformed data slips in.

## Destructive Git Operations

Pause and obtain explicit `"yes"` confirmation before any history-rewriting git command (`rebase -i`, `rebase --onto`, `commit --amend` on pushed/non-HEAD commits, `reset --hard` to older commits, `filter-branch`/`filter-repo`, `push --force`/`--force-with-lease`, deleting/renaming shared branches/tags, `reflog expire`), stating exact affected SHAs/descendants, broken external refs/CI/mirrors, irreversibility, and terminal UTF-8 cleanliness (`chcp 65001` on Windows).

## Project Skills

Load the relevant guide in `.claude/skills/` before modifying these subsystems:

- `.claude/skills/dual-backend-command/SKILL.md` — adding/changing IPC commands or migrations
- `.claude/skills/layout-engine-tuning/SKILL.md` — changing pedigree layout or collision solvers
- `.claude/skills/clinical-genetics-review/SKILL.md` — changing Mendelian risk, inbreeding, validation, or clinical exporters

## Judgment Scope (Where Tools Cannot Decide)

Automated typechecks (`tsconfig.base.json`), ESLint, `check:deadcode`, `check:migrations`, `check:tauri-commands`, Vitest/Playwright, and Cargo Clippy enforce structural, boundary, and regression invariants automatically. Human/agent engineering judgment is reserved strictly for:

- **Clinical genetics validity:** appropriateness of pedigree risk approximations, consanguinity handling, and genetic counseling UX copy.
- **Visual readability & clinical ergonomics:** edge routing clarity, spacing aesthetics, focus navigation, and dialog clarity beyond geometric collision rules.
- **Threat-model changes:** modifying encryption envelopes, relay headers/CSP, key wrapping, or PHI scrub rules.
- **API & schema evolution:** breaking `.ppro` import compatibility or SQLite migration upgrade semantics for existing clinical databases.

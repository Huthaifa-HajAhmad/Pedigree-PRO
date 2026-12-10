---
name: dual-backend-command
description: Use when adding, modifying, or removing any IPC command across Tauri Rust, Browser sql.js backend, or @workspace/api-client-react.
---

# Dual-Backend IPC Command Checklist

Every IPC command in Pedigree PRO must maintain 3-way parity across the shared TypeScript contract, Browser standalone backend, and Tauri Rust backend.

## Workflow

1. **Tauri Rust (`artifacts/ppro/src-tauri/src/`):**
   - Implement the handler in `commands.rs` (or domain module) annotated with `#[tauri::command(rename_all = "snake_case")]`.
   - For partial updates, use `Option<Option<T>>` with `deserialize_double_option` and `#[serde(default)]` so omitted keys preserve DB columns while explicit `null` clears nullable fields.
   - Register the command inside `tauri::generate_handler![...]` in `src-tauri/src/lib.rs`.
2. **Browser Backend (`lib/browser-backend/src/`):**
   - Implement the matching snake_case function under `commands/*.ts` and re-export it from `lib/browser-backend/src/index.ts`.
   - Use Zod boundary validation when accepting untrusted JSON envelopes, without altering canonical raw payload bytes prior to provenance hash checks.
3. **Shared Contract (`lib/api-client-react/src/`):**
   - Add the command's `{ args, result }` signature to `IpcContract` and `IPC_COMMAND_NAMES` in `lib/api-client-react/src/ipc-contract.ts`.
   - Expose a typed wrapper in `backend-client.ts` / `hooks.ts` / `index.ts`. Frontend code in `artifacts/ppro/src/` must import from `@workspace/api-client-react` — never directly from `@tauri-apps/api/core` or `@workspace/browser-backend`.
4. **Database Schema Changes (`lib/db/migrations/`):**
   - Add `NNN_description.sql` to `lib/db/migrations/`, run `pnpm run sync:migrations` to update `lib/browser-backend/src/migrations.generated.ts`, and wire it in `artifacts/ppro/src-tauri/src/db.rs` and `database/tests/encryption.rs`.
5. **Verify Before Finishing:**
   - `pnpm run check:migrations`
   - `pnpm run check:tauri-commands`
   - `pnpm run typecheck`
   - `pnpm --filter @workspace/ppro exec vitest run src/test/browser-command-parity.test.ts src/test/desktop-ipc-parity.test.ts`
   - `pnpm run check:rust`

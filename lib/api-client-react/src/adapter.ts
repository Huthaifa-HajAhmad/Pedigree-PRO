/**
 * Pedigree PRO — Unified API Adapter
 *
 * Routes all data operations through the appropriate backend:
 * - Tauri desktop: invoke() Rust commands via IPC
 * - Browser standalone: sql.js WASM SQLite + IndexedDB + Web Crypto API
 *
 * Per ADR-004 §3.1: The Tauri command API is the canonical backend for desktop mode.
 * The browser backend re-implements the same command surface in TypeScript using
 * sql.js (SQLite WASM) and IndexedDB for persistence.
 *
 * No server required. No REST API. No internet needed.
 */

// =============================================================================
// Mode Detection
// =============================================================================

export type ApiMode = "tauri" | "browser";

/**
 * True when the app is running inside the Tauri desktop shell.
 *
 * Tauri v2 exposes `__TAURI_INTERNALS__` by default; `__TAURI__` only exists when
 * `app.withGlobalTauri` is enabled in `tauri.conf.json`. Checking only
 * `__TAURI__` made desktop builds silently fall through to the sql.js browser
 * backend, so both globals are recognised here.
 */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const globals = window as unknown as Record<string, unknown>;
  return "__TAURI_INTERNALS__" in globals || "__TAURI__" in globals;
}

export function detectApiMode(): ApiMode {
  return isTauriRuntime() ? "tauri" : "browser";
}

// =============================================================================
// Typed Command Contract
// =============================================================================

import type { CommandName, IpcArgs, IpcResult } from "./ipc-contract";
export type { CommandName, IpcArgs, IpcContract, IpcResult } from "./ipc-contract";

type CommandDispatchMap = {
  [K in CommandName]: IpcArgs<K> extends undefined
    ? () => IpcResult<K> | Promise<IpcResult<K>>
    : (args: IpcArgs<K>) => IpcResult<K> | Promise<IpcResult<K>>;
};

// =============================================================================
// Generic API Call
// =============================================================================

let browserBackend: typeof import("@workspace/browser-backend") | null = null;
let browserBackendInitError: Error | null = null;
let initPromise: Promise<typeof import("@workspace/browser-backend")> | null = null;

async function getBrowserBackend() {
  if (browserBackendInitError) {
    console.error("Browser backend initialization failure:", browserBackendInitError);
    throw new Error(
      "Browser database engine failed to initialize.\n\n" +
        "Please verify browser storage permissions and reload the page.",
    );
  }

  if (!browserBackend) {
    if (!initPromise) {
      initPromise = (async () => {
        try {
          browserBackend = await import("@workspace/browser-backend");
          await browserBackend.initDb();
          return browserBackend;
        } catch (error) {
          browserBackendInitError = error instanceof Error ? error : new Error(String(error));
          throw browserBackendInitError;
        }
      })();
    }
    await initPromise;
  }
  return browserBackend;
}

export function getBackendInitError(): Error | null {
  return browserBackendInitError;
}

/**
 * Makes a typed API call, routing through Tauri invoke() or the browser backend based on mode.
 */
export async function apiCall<K extends CommandName>(
  command: K,
  ...rest: undefined extends IpcArgs<K> ? [args?: IpcArgs<K>] : [args: IpcArgs<K>]
): Promise<IpcResult<K>> {
  const args = rest[0];
  const mode = detectApiMode();

  if (mode === "tauri") {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<IpcResult<K>>(command, args as Record<string, unknown> | undefined);
  }

  const backend = await getBrowserBackend();
  if (!backend) throw new Error("Browser backend not initialized");

  const commandMap = backend as unknown as CommandDispatchMap;
  const fn = commandMap[command];

  if (typeof fn !== "function") {
    throw new Error(`Browser backend does not implement command: ${command}`);
  }

  return await (fn as (input?: IpcArgs<K>) => Promise<IpcResult<K>> | IpcResult<K>)(args);
}

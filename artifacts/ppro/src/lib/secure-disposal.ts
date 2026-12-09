/**
 * Pedigree PRO — Secure Disposal & Right-to-Erasure
 *
 * Permanently wipes all client-side data, databases, private keys,
 * cache stores, and session tokens from the local browser environment.
 *
 * Every step is best-effort, but failures are *collected* rather than logged and
 * forgotten: "Erase All Local Data" must not report success while clinical data
 * (or key material) is still on disk.
 */

export interface SecureDisposeReport {
  /** True only when every erase step completed. */
  ok: boolean;
  /** Human-readable descriptions of the steps that failed. */
  failures: string[];
}

// Known database names, wiped even when the browser cannot list databases.
const KNOWN_DBS = ["pedigree-pro-db", "pedigree-pro-keys", "pedigree_pro", "keyval-store"];

export async function secureDispose(): Promise<SecureDisposeReport> {
  const failures: string[] = [];
  await closeDatabaseConnections(failures);
  clearWebStorage(failures);
  await wipeIndexedDb(failures);
  await wipeDesktopDatabase(failures);
  await clearCaches(failures);
  clearCookies(failures);

  if (failures.length > 0) {
    console.error("[secureDispose] Erase incomplete:", failures);
  }
  return { ok: failures.length === 0, failures };
}

// Stops background auto-save and closes the app's own database connections. A database cannot be
// deleted while one of them is open.
async function closeDatabaseConnections(failures: string[]): Promise<void> {
  try {
    const { stopAutoSave, closeAppStores } = await import("@workspace/browser-backend");
    stopAutoSave();
    await closeAppStores();
  } catch (err) {
    failures.push(`close database connections (${describe(err)})`);
  }
}

function clearWebStorage(failures: string[]): void {
  clearStorage("localStorage", failures);
  clearStorage("sessionStorage", failures);
}

// The storage is read inside the try, because reading it can throw when the browser blocks storage.
function clearStorage(kind: "localStorage" | "sessionStorage", failures: string[]): void {
  try {
    const storage = window[kind];
    storage.clear();
    if (storage.length > 0) failures.push(`${kind} still has entries`);
  } catch (err) {
    failures.push(`${kind} (${describe(err)})`);
  }
}

// Deletes every known database, plus any others the browser can list.
async function wipeIndexedDb(failures: string[]): Promise<void> {
  const dbNamesToWipe = new Set<string>(KNOWN_DBS);
  try {
    if (typeof indexedDB !== "undefined" && "databases" in indexedDB) {
      for (const db of await indexedDB.databases()) {
        if (db.name) dbNamesToWipe.add(db.name);
      }
    }
  } catch (err) {
    failures.push(`enumerate IndexedDB (${describe(err)})`);
  }

  for (const name of dbNamesToWipe) {
    const error = await deleteDatabase(name);
    if (error) failures.push(`IndexedDB "${name}" (${error})`);
  }
}

/**
 * Deletes one IndexedDB database. Resolves to an error description, or null when
 * the database is gone. A blocked deletion is reported as a failure because the
 * data is still on disk.
 */
function deleteDatabase(name: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve(null);
      req.onerror = () => resolve("deletion request failed");
      req.onblocked = () => resolve("deletion blocked by an open connection");
    } catch (err) {
      resolve(describe(err));
    }
  });
}

// Desktop mode: the native side wipes its database, backups and keychain entries.
async function wipeDesktopDatabase(failures: string[]): Promise<void> {
  const isTauri = typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
  if (!isTauri) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("wipe_all_data");
  } catch (err) {
    failures.push(`desktop database wipe (${describe(err)})`);
  }
}

async function clearCaches(failures: string[]): Promise<void> {
  try {
    if (!("caches" in window)) return;
    for (const name of await caches.keys()) {
      if (!(await caches.delete(name))) failures.push(`cache "${name}"`);
    }
  } catch (err) {
    failures.push(`cache stores (${describe(err)})`);
  }
}

// Expires every cookie visible to the page, for the current path and for the current domain.
function clearCookies(failures: string[]): void {
  try {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0]?.trim();
      if (name) {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
      }
    });
  } catch (err) {
    failures.push(`cookies (${describe(err)})`);
  }
}

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

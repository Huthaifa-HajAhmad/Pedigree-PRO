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

export async function secureDispose(): Promise<SecureDisposeReport> {
  const failures: string[] = [];

  // Stop background database auto-save and close active connections
  try {
    const { stopAutoSave } = await import("@workspace/browser-backend");
    stopAutoSave();
  } catch (err) {
    failures.push(`stop auto-save (${describe(err)})`);
  }

  // Clear all localStorage data
  try {
    localStorage.clear();
    if (localStorage.length > 0) failures.push("localStorage still has entries");
  } catch (err) {
    failures.push(`localStorage (${describe(err)})`);
  }

  // Clear sessionStorage
  try {
    sessionStorage.clear();
    if (sessionStorage.length > 0) failures.push("sessionStorage still has entries");
  } catch (err) {
    failures.push(`sessionStorage (${describe(err)})`);
  }

  // Wipe IndexedDB: explicit list of all known databases + dynamic enumeration
  const KNOWN_DBS = ["pedigree-pro-db", "pedigree-pro-keys", "keyval-store"];
  const dbNamesToWipe = new Set<string>(KNOWN_DBS);

  try {
    if (typeof indexedDB !== "undefined" && "databases" in indexedDB) {
      const databases = await indexedDB.databases();
      for (const db of databases) {
        if (db.name) {
          dbNamesToWipe.add(db.name);
        }
      }
    }
  } catch (err) {
    failures.push(`enumerate IndexedDB (${describe(err)})`);
  }

  for (const name of dbNamesToWipe) {
    const error = await deleteDatabase(name);
    if (error) failures.push(`IndexedDB "${name}" (${error})`);
  }

  // Desktop mode: trigger native database, backup, and keychain wipe
  const isTauri = typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
  if (isTauri) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("wipe_all_data");
    } catch (err) {
      failures.push(`desktop database wipe (${describe(err)})`);
    }
  }

  // Clear CacheStorage
  try {
    if ("caches" in window) {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        if (!(await caches.delete(name))) failures.push(`cache "${name}"`);
      }
    }
  } catch (err) {
    failures.push(`cache stores (${describe(err)})`);
  }

  // Clear all cookies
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

  if (failures.length > 0) {
    console.error("[secureDispose] Erase incomplete:", failures);
  }

  return { ok: failures.length === 0, failures };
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

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export async function secureDisposalWithConfirmation(): Promise<boolean> {
  const confirmed = window.confirm(
    "Permanently wipe ALL pedigree clinical data, patient records, encryption keys, and profiles from this device?\n\n" +
    "This action cannot be undone.\n\n" +
    "Click OK to proceed to final confirmation."
  );

  if (!confirmed) return false;

  const confirmation = window.prompt("Type DELETE to confirm complete device wipe:");
  if (confirmation !== "DELETE") return false;

  const report = await secureDispose();
  if (!report.ok) {
    // Do not reload into a half-wiped state or imply success.
    window.alert(
      "Pedigree PRO could not erase every item from this device:\n\n" +
      report.failures.map((f) => `• ${f}`).join("\n") +
      "\n\nClose other Pedigree PRO tabs and try again."
    );
    return false;
  }

  window.location.reload();
  return true;
}

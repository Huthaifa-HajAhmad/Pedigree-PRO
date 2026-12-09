import { SAFETY_STORE } from "../db/app-store";
import type { SafetySnapshot } from "./types";

/**
 * Saves the current database, encrypted, as a safety copy before a restore
 * overwrites it. Throws when the copy cannot be written, so the restore stops
 * instead of running with no way back.
 */
export async function saveSafetySnapshot(): Promise<void> {
  const { exportDb } = await import("../db/blob");
  const { getOrCreateDbKey, encryptDbBlob } = await import("../crypto-store/db-key");
  const { set, keys, del } = await import("idb-keyval");
  const safetyStore = SAFETY_STORE;
  const newSnapshotId = `pre_restore_${Date.now()}`;
  try {
    const currentBytes = await exportDb();
    const key = await getOrCreateDbKey();
    const { ciphertext, iv } = await encryptDbBlob(currentBytes, key);
    await set(newSnapshotId, { ciphertext, iv, created_at: new Date().toISOString() }, safetyStore);
  } catch (err) {
    throw new Error(
      `Restore was not started: the current data could not be saved as a safety copy (${err instanceof Error ? err.message : String(err)})`
    );
  }

  // Prune safety snapshots to keep at most the latest 2
  const allKeys = await keys(safetyStore);
  const snapshotKeys = allKeys
    .filter((k): k is string => typeof k === "string" && k.startsWith("pre_restore_"))
    .sort();
  while (snapshotKeys.length > 2) {
    const oldest = snapshotKeys.shift()!;
    await del(oldest, safetyStore);
  }
}

export async function get_safety_snapshots(): Promise<SafetySnapshot[]> {
  try {
    const { keys, get } = await import("idb-keyval");
    const safetyStore = SAFETY_STORE;
    const allKeys = await keys(safetyStore);
    const snapshotKeys = allKeys
      .filter((k): k is string => typeof k === "string" && k.startsWith("pre_restore_"))
      .sort()
      .reverse();

    const snapshots: SafetySnapshot[] = [];
    for (const key of snapshotKeys) {
      const data = await get<{ created_at?: string }>(key, safetyStore);
      if (data?.created_at) {
        snapshots.push({ id: key, created_at: data.created_at });
      }
    }
    return snapshots;
  } catch (err) {
    console.warn("[get_safety_snapshots] Failed to load safety snapshots:", err);
    return [];
  }
}

export async function restore_safety_snapshot(args: { snapshot_id: string }): Promise<void> {
  const { get } = await import("idb-keyval");
  const { getOrCreateDbKey, decryptDbBlob } = await import("../crypto-store/db-key");
  const { importDb } = await import("../db/blob");
  const safetyStore = SAFETY_STORE;
  const snapshot = await get<{ ciphertext?: Uint8Array; iv?: Uint8Array }>(args.snapshot_id, safetyStore);

  if (!snapshot || !snapshot.ciphertext || !snapshot.iv) {
    throw new Error(`Safety snapshot not found or corrupted: ${args.snapshot_id}`);
  }

  const key = await getOrCreateDbKey();
  const dbBytes = await decryptDbBlob(snapshot.ciphertext, snapshot.iv, key);
  // Restoring an older copy overwrites the current data, so keep that data first.
  await saveSafetySnapshot();
  await importDb(dbBytes);
}

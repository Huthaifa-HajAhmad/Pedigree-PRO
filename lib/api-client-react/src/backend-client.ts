/**
 * Pedigree PRO — Backend Client
 *
 * Type-safe wrappers around the unified API adapter.
 * Each function corresponds to a command handler in either:
 * - Rust backend (Tauri desktop mode)
 * - Browser backend (sql.js + IndexedDB mode)
 *
 * Per ADR-004 §3.1: The adapter routes to the appropriate backend automatically.
 */

import type { Colleague, SaveColleagueInput, ShareEventInput } from "@workspace/browser-backend";
import { apiCall, detectApiMode } from "./adapter";

// =============================================================================
// Profile Types & Operations
// =============================================================================

export interface LocalProfile {
  id: string;
  display_name: string;
  role_label: string;
  public_key: string;
  private_key?: string;
  created_at: string;
  last_used_at: string;
}

export interface CreateProfileInput {
  display_name: string;
  role_label: string;
}

export function listProfiles(): Promise<LocalProfile[]> {
  return apiCall("list_profiles");
}

export async function createProfile(input: CreateProfileInput): Promise<LocalProfile> {
  const mode = detectApiMode();
  if (mode === "browser") {
    const { generateEd25519Keypair } = await import("@workspace/crypto");
    const { publicKey, privateKey } = await generateEd25519Keypair();
    const result = await apiCall("create_profile", {
      ...input,
      public_key: publicKey,
    });
    // Store private key in IndexedDB for browser mode (no OS keychain). If that
    // fails (quota, private browsing), remove the profile row again so a retry
    // does not leave an unsigned duplicate profile behind.
    try {
      await apiCall("store_profile_key", {
        profile_id: result.id,
        private_key: privateKey,
      });
    } catch (err) {
      await apiCall("delete_profile", { profile_id: result.id }).catch(() => undefined);
      throw err;
    }
    return result;
  }
  // Tauri mode: backend generates keypair, stores private key in OS Keychain, returns profile
  return apiCall("create_profile", { input });
}

export function switchProfile(profileId: string): Promise<LocalProfile> {
  return apiCall("switch_profile", { profile_id: profileId });
}

export function deleteProfile(profileId: string): Promise<void> {
  return apiCall("delete_profile", { profile_id: profileId });
}

export function updateProfile(input: { id: string; display_name: string; role_label: string }): Promise<LocalProfile> {
  return apiCall("update_profile", input);
}

export async function storeProfilePrivateKey(profileId: string, privateKey: string): Promise<void> {
  return apiCall("store_profile_key", { profile_id: profileId, private_key: privateKey });
}

export async function getProfilePrivateKey(profileId: string): Promise<string | null> {
  try {
    return await apiCall("get_profile_key", { profile_id: profileId });
  } catch {
    return null;
  }
}

export async function deleteProfilePrivateKey(profileId: string): Promise<void> {
  return apiCall("delete_profile_key", { profile_id: profileId });
}

export async function listProfilePrivateKeys(): Promise<{ profileId: string; privateKey: string }[]> {
  try {
    const keys = await apiCall("list_profile_keys");
    return keys.map((k) => ({ profileId: k.profile_id, privateKey: k.private_key }));
  } catch {
    return [];
  }
}

// =============================================================================
// Patient Types & Operations
// =============================================================================

export interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  sex: string | null;
  ethnicity: string | null;
  referral_reason: string | null;
  clinician_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePatientInput {
  first_name: string;
  last_name: string;
  date_of_birth?: string | null;
  sex?: string | null;
  ethnicity?: string | null;
  referral_reason?: string | null;
  clinician_key?: string | null;
}

export function listPatients(search?: string): Promise<Patient[]> {
  return apiCall("list_patients", search ? { search } : undefined);
}

export function getPatient(id: number): Promise<Patient> {
  return apiCall("get_patient", { id });
}

export function createPatient(input: CreatePatientInput): Promise<Patient> {
  const mode = detectApiMode();
  if (mode === "tauri") {
    return apiCall("create_patient", { input });
  }
  return apiCall("create_patient", input);
}

export function updatePatient(id: number, input: Partial<CreatePatientInput>): Promise<Patient> {
  return apiCall("update_patient", { id, input });
}

export function deletePatient(id: number): Promise<void> {
  return apiCall("delete_patient", { id });
}

// =============================================================================
// Pedigree Types & Operations
// =============================================================================

export interface PedigreeSummary {
  id: number;
  title: string;
  patient_id: number | null;
  node_count: number;
  version_count: number;
  creator_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pedigree {
  id: number;
  title: string;
  patient_id: number | null;
  canvas_data: string | null;
  canvas_hash: string | null;
  notes: string | null;
  creator_key: string | null;
  creator_signature: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePedigreeInput {
  title: string;
  patient_id?: number | null;
  canvas_data?: string | null;
  canvas_hash?: string | null;
  notes?: string | null;
  creator_key: string;
  creator_signature?: string | null;
}

export function listPedigrees(patientId?: number, search?: string): Promise<PedigreeSummary[]> {
  return apiCall("list_pedigrees", {
    patient_id: patientId,
    search,
  });
}

export function getPedigree(id: number): Promise<Pedigree> {
  return apiCall("get_pedigree", { id });
}

export function createPedigree(input: CreatePedigreeInput): Promise<Pedigree> {
  const mode = detectApiMode();
  if (mode === "tauri") {
    return apiCall("create_pedigree", { input });
  }
  return apiCall("create_pedigree", input);
}

export function updatePedigree(id: number, input: Partial<CreatePedigreeInput>): Promise<Pedigree> {
  return apiCall("update_pedigree", { id, input });
}

export function deletePedigree(id: number): Promise<void> {
  return apiCall("delete_pedigree", { id });
}

// =============================================================================
// Version Types & Operations
// =============================================================================

export interface PedigreeVersion {
  id: number;
  pedigree_id: number;
  version_number: number;
  label: string | null;
  canvas_data: string;
  canvas_hash: string | null;
  thumbnail: string | null;
  saver_key: string | null;
  saver_signature: string | null;
  nodes_count?: number | null;
  couple_count?: number | null;
  created_at: string;
}

export interface SaveVersionInput {
  label?: string | null;
  canvas_data: string;
  canvas_hash?: string | null;
  thumbnail?: string | null;
  saver_key: string;
  saver_signature?: string | null;
}

export function listVersions(pedigreeId: number): Promise<PedigreeVersion[]> {
  return apiCall("list_versions", { pedigree_id: pedigreeId });
}

export function saveVersion(pedigreeId: number, input: SaveVersionInput): Promise<PedigreeVersion> {
  return apiCall("save_version", { pedigree_id: pedigreeId, input });
}

export function restoreVersion(pedigreeId: number, versionId: number): Promise<Pedigree> {
  return apiCall("restore_version", { pedigree_id: pedigreeId, version_id: versionId });
}

export function deleteVersion(pedigreeId: number, versionId: number): Promise<{ deleted: boolean }> {
  return apiCall("delete_version", { pedigree_id: pedigreeId, version_id: versionId });
}

// =============================================================================
// Dashboard Types & Operations
// =============================================================================

export interface DashboardStats {
  total_patients: number;
  total_pedigrees: number;
  total_profiles: number;
  pedigrees_this_week: number;
  pedigrees_this_month: number;
}

export interface ActivityItem {
  id: number;
  action: string;
  subject: string;
  actor_key: string | null;
  timestamp: string;
}

export function getDashboardStats(): Promise<DashboardStats> {
  return apiCall("get_dashboard_stats");
}

export function getRecentActivity(limit?: number): Promise<ActivityItem[]> {
  return apiCall("get_recent_activity", limit ? { limit } : undefined);
}

export function clearActivityLog(): Promise<void> {
  return apiCall("clear_activity_log");
}

// =============================================================================
// Preferences Types & Operations
// =============================================================================

export interface Preferences {
  device_id: string;
  theme: string;
  updated_at: string;
}

export function getPreferences(): Promise<Preferences> {
  return apiCall("get_preferences");
}

export function savePreferences(theme: string): Promise<Preferences> {
  return apiCall("save_preferences", { theme });
}

// =============================================================================
// Sharing Types & Operations
// =============================================================================

export interface ShareResult {
  share_token: string;
  share_url: string;
  revoke_token?: string;
  expires_at?: string;
}

/** Returns the unencrypted JSON for a share link. Encrypt it before it leaves the device. */
export function sharePedigree(
  pedigreeId: number,
  options: { exporter_key: string; sender_name?: string; include_versions?: boolean },
): Promise<string> {
  return apiCall("share_pedigree", { pedigree_id: pedigreeId, ...options });
}

export function logShareEvent(event: ShareEventInput): Promise<void> {
  return apiCall("log_share_event", { ...event });
}

export function importPedigreeFromJson(jsonContent: string, importerKey: string): Promise<Pedigree> {
  return apiCall("import_pedigree_from_json", { json_content: jsonContent, importer_key: importerKey });
}

// =============================================================================
// Import (Native .ppro + Legacy)
// =============================================================================

/** Summary returned by legacy database import. */
export interface LegacyImportSummary {
  patients_imported: number;
  pedigrees_imported: number;
  versions_imported: number;
  activity_entries_imported: number;
  migration_profile_key: string;
}

/**
 * Exports a pedigree in .ppro format (JSON with provenance, version history, annotations).
 * Returns the JSON string suitable for saving to a .ppro file.
 */
export interface RelayPayload {
  ciphertext: string;
  encrypted_key: string;
}

export function relayShare(ciphertext: string, encryptedKey: string, ttlHours?: number): Promise<ShareResult> {
  return apiCall("relay_share", { ciphertext, encrypted_key: encryptedKey, ttl_hours: ttlHours });
}

export function relayReceive(shareToken: string): Promise<RelayPayload> {
  return apiCall("relay_receive", { share_token: shareToken });
}

export function relayRevoke(shareToken: string, revokeToken?: string): Promise<void> {
  return apiCall("relay_revoke", { share_token: shareToken, revoke_token: revokeToken });
}

export function relayReply(shareToken: string, ciphertext: string): Promise<void> {
  return apiCall("relay_reply", { share_token: shareToken, ciphertext });
}

export function relayReadReply(shareToken: string, revokeToken: string): Promise<string | null> {
  return apiCall("relay_read_reply", { share_token: shareToken, revoke_token: revokeToken });
}

export function listColleagues(): Promise<Colleague[]> {
  return apiCall("list_colleagues");
}

export function saveColleague(input: SaveColleagueInput): Promise<Colleague> {
  return apiCall("save_colleague", { input });
}

export function deleteColleague(id: number): Promise<void> {
  return apiCall("delete_colleague", { id });
}

export function exportPedigreePpro(pedigreeId: number, exporterKey: string): Promise<string> {
  return apiCall("export_pedigree_ppro", { pedigree_id: pedigreeId, exporter_key: exporterKey });
}

/**
 * Imports a pedigree from a native .ppro JSON file.
 * Path A: Current program files produced by Pedigree PRO export.
 *
 * @param path Filesystem path to the .ppro file
 * @param importerKey The importer's Ed25519 public key
 */
export function importPedigreeNative(path: string, importerKey: string): Promise<Pedigree> {
  return apiCall("import_pedigree_native", { path, importer_key: importerKey });
}

/**
 * Imports an entire legacy SQLite database.
 * Path B: Migration from the original HaploPainter tool.
 *
 * @param path Filesystem path to the legacy .db file
 * @returns Summary with counts of all imported records and the migration profile key
 */
export function importPedigreeLegacy(path: string): Promise<LegacyImportSummary> {
  return apiCall("import_pedigree_legacy", { path });
}

// =============================================================================
// Database Management (Backup, Restore, Key Rotation)
// =============================================================================

/**
 * Creates a timestamped backup of the encrypted database file.
 * Returns the filesystem path (Tauri) or base64-encoded backup (browser).
 */
export function backupDatabase(passphrase?: string): Promise<string> {
  const mode = detectApiMode();
  if (mode === "browser") {
    return apiCall("backup_database", { passphrase });
  }
  return apiCall("backup_database");
}

/**
 * Restores the database from a backup.
 * @param backupPathOrData Filesystem path (Tauri) or base64-encoded backup data (browser)
 * @param passphrase Optional passphrase for decrypting v2 portable backups
 */
export function restoreDatabase(backupPathOrData: string, passphrase?: string): Promise<void> {
  const mode = detectApiMode();
  if (mode === "browser") {
    return apiCall("restore_database", { backup_data: backupPathOrData, passphrase });
  }
  return apiCall("restore_database", { backup_path: backupPathOrData });
}

/**
 * Rotates the SQLCipher encryption key.
 * Generates a new master secret, re-encrypts the database, and stores the new key.
 */
export function rotateEncryptionKey(): Promise<void> {
  return apiCall("rotate_key");
}

export interface SafetySnapshot {
  id: string;
  created_at: string;
}

/**
 * Retrieves the available pre-restore safety snapshots.
 */
export function getSafetySnapshots(): Promise<SafetySnapshot[]> {
  return apiCall("get_safety_snapshots");
}

/**
 * Restores the database from a designated pre-restore safety snapshot.
 */
export function restoreSafetySnapshot(snapshotId: string): Promise<void> {
  return apiCall("restore_safety_snapshot", { snapshot_id: snapshotId });
}

/**
 * Permanently wipes all local database data, backups, and profile keys via the active backend.
 */
export function wipeAllData(): Promise<void> {
  return apiCall("wipe_all_data");
}

/**
 * Stops browser auto-save timers before erasing IndexedDB stores. No-op in Tauri mode.
 */
export async function stopBrowserAutoSave(): Promise<void> {
  if (detectApiMode() !== "browser") return;
  const { stopAutoSave } = await import("@workspace/browser-backend");
  stopAutoSave();
}

/**
 * Configures native webview zoom controls (no-op in browser mode).
 */
export function disableZoom(): Promise<void> {
  return apiCall("disable_zoom");
}

/**
 * Encrypts a local draft payload using the device-bound AES-GCM draft key in IndexedDB.
 */
export async function encryptDraft(payload: string): Promise<string> {
  const { encryptDraft: backendEncryptDraft } = await import("@workspace/browser-backend");
  return backendEncryptDraft(payload);
}

/**
 * Decrypts a local draft payload sealed with the device-bound AES-GCM draft key.
 */
export async function decryptDraft(encrypted: string): Promise<string> {
  const { decryptDraft: backendDecryptDraft } = await import("@workspace/browser-backend");
  return backendDecryptDraft(encrypted);
}

export { validatePproExport } from "@workspace/browser-backend";
export type { PproExport } from "@workspace/browser-backend";

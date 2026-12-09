/**
 * Pedigree PRO — Browser Backend
 *
 * sql.js WASM SQLite + IndexedDB persistence + Web Crypto API.
 * Re-implements the Rust command surface in TypeScript for browser standalone mode.
 *
 * No server. No Tauri. Works entirely in the browser.
 *
 * This file is the package's public entry point. Each command lives in its own module.
 */

export { initDb, stopAutoSave } from "./db/init";
export { saveDb } from "./db/persistence";
export { getOrCreateDbKey, encryptDbBlob, decryptDbBlob, DatabaseKeyUnreadableError } from "./crypto-store/db-key";
export { restoreBackupWithNewKey } from "./db/recovery";
export { closeAppStores } from "./db/app-store";
export { storeProfilePrivateKey, getProfilePrivateKey, listProfilePrivateKeys } from "./crypto-store/profile-keys";
export type { ProfilePrivateKeyList } from "./crypto-store/profile-keys";
export { encryptDraft, decryptDraft, getRawDraftKeyStorageForTesting } from "./crypto-store/draft-key";
export { clearKeyStoreForTesting } from "./crypto-store/key-slots";

// Command functions the adapter routes to
export { list_profiles, create_profile, switch_profile, delete_profile, update_profile } from "./commands/profileCommands";
export { list_patients, get_patient, create_patient, update_patient, delete_patient } from "./commands/patientCommands";
export { list_pedigrees, get_pedigree, create_pedigree, update_pedigree, delete_pedigree } from "./commands/pedigreeCommands";
export { list_versions, get_version, save_version, restore_version, delete_version } from "./commands/versionCommands";
export { get_dashboard_stats, get_recent_activity, clear_activity_log, get_preferences, save_preferences } from "./commands/auditCommands";
export { share_pedigree } from "./commands/sharing/share";
export { import_shared } from "./commands/sharing/import-shared";
export { decode_shared_pedigree } from "./commands/sharing/decode-shared";
export { relay_share, relay_revoke } from "./commands/sharing/relay-client";
export {
  compressString,
  toBase64url,
  fromBase64urlToBase64,
  bytesToBase64,
  base64ToBytes,
  decompressBytes,
  isGzipCompressed,
} from "./commands/sharing/encoding";
export { import_pedigree_native } from "./commands/import-pedigree-native";
export { validatePproExport } from "./commands/ppro-validate";
export { export_pedigree_ppro } from "./commands/export-pedigree";
export { backup_database, restore_database, get_key_storage_fallback } from "./commands/backup-commands";
export { get_safety_snapshots, restore_safety_snapshot } from "./commands/safety-snapshots";
export { sign_canvas_hash } from "./commands/signingCommands";
export { get_startup_error } from "./commands/startupCommands";
export type { StartupError } from "./commands/startupCommands";
export type { CanvasSignature } from "./commands/signingCommands";
export { rotate_key } from "./commands/keyRotationCommands";

export type {
  LocalProfile,
  CreateProfileInput,
  Patient,
  CreatePatientInput,
  PedigreeSummary,
  Pedigree,
  PedigreeImportResult,
  CreatePedigreeInput,
  PedigreeVersion,
  PedigreeVersionSummary,
  SaveVersionInput,
  DashboardStats,
  ActivityItem,
  Preferences,
  ShareResult,
  ShareLinkResult,
  SharedPedigreeView,
  SafetySnapshot,
} from "./commands/types";

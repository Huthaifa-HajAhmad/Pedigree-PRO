/**
 * Pedigree PRO — Browser Backend
 *
 * sql.js WASM SQLite + IndexedDB persistence + Web Crypto API.
 * Re-implements the Rust command surface in TypeScript for browser standalone mode.
 *
 * No server. No Tauri. Works entirely in the browser.
 */

export { initDb, saveDb, stopAutoSave } from "./db";
export {
  getOrCreateDbKey,
  storeProfilePrivateKey,
  getProfilePrivateKey,
  deleteProfilePrivateKey,
  listProfilePrivateKeys,
  encryptDbBlob,
  decryptDbBlob,
  encryptDraft,
  decryptDraft,
  getRawDraftKeyStorageForTesting,
  clearKeyStoreForTesting,
} from "./crypto-store";

// Re-export all command functions so the adapter can route to them
export {
  list_profiles,
  create_profile,
  switch_profile,
  delete_profile,
  update_profile,
  store_profile_key,
  get_profile_key,
  delete_profile_key,
  list_profile_keys,
  list_patients,
  get_patient,
  create_patient,
  update_patient,
  delete_patient,
  list_pedigrees,
  get_pedigree,
  create_pedigree,
  update_pedigree,
  delete_pedigree,
  list_versions,
  save_version,
  restore_version,
  delete_version,
  get_dashboard_stats,
  get_recent_activity,
  clear_activity_log,
  get_preferences,
  save_preferences,
  disable_zoom,
  share_pedigree,
  import_shared,
  decode_shared_pedigree,
  import_pedigree_native,
  import_pedigree_from_json,
  validatePproExport,
  CanvasNodeSchema,
  CanvasEdgeSchema,
  CanvasAnnotationSchema,
  CanvasDataSchema,
  PproExportEnvelopeSchema,
  import_pedigree_legacy,
  export_pedigree_ppro,
  backup_database,
  restore_database,
  get_safety_snapshots,
  restore_safety_snapshot,
  rotate_key,
  wipe_all_data,
  relay_share,
  relay_receive,
  relay_revoke,
} from "./commands";

export {
  compressString,
  toBase64url,
  fromBase64urlToBase64,
  bytesToBase64,
  base64ToBytes,
  decompressBytes,
  isGzipCompressed,
  MAX_SHARE_INFLATED_BYTES,
  SHARE_LOCKED_MESSAGE,
} from "./commands";

export type {
  LocalProfile,
  CreateProfileInput,
  Patient,
  CreatePatientInput,
  PedigreeSummary,
  Pedigree,
  CreatePedigreeInput,
  PedigreeVersion,
  SaveVersionInput,
  DashboardStats,
  ActivityItem,
  Preferences,
  ShareResult,
  SharedPedigreeView,
  LegacyImportSummary,
  SafetySnapshot,
  PproExport,
} from "./commands";

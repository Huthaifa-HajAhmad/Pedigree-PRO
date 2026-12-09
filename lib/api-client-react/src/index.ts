// Pedigree PRO — Unified API Client (React Query Hooks + Direct Functions)
//
// This file is the package's public entry point. Each domain lives in its own module.

// Unified API adapter (Tauri desktop + browser standalone)
export { apiCall, detectApiMode, isTauriRuntime, getBackendInitError } from "./adapter";
export type { ApiMode } from "./adapter";
export { getShareFragment, resetShareFragmentCache } from "./share-fragment";

// Direct API functions (for imperative calls, not React Query)
export { listProfiles, createProfile, switchProfile, deleteProfile, signCanvasHash } from "./backend-client/profiles";
export type { LocalProfile, CreateProfileInput } from "./backend-client/profiles";

export { listPatients, getPatient, createPatient, updatePatient, deletePatient } from "./backend-client/patients";
export type { Patient, CreatePatientInput } from "./backend-client/patients";

export {
  listPedigrees,
  getPedigree,
  createPedigree,
  updatePedigree,
  deletePedigree,
  exportPedigreePpro,
  importPedigreeNative,
  importPedigreeFromJson,
} from "./backend-client/pedigrees";
export type { PedigreeSummary, Pedigree, CreatePedigreeInput } from "./backend-client/pedigrees";

export { listVersions, getVersion, saveVersion, restoreVersion } from "./backend-client/versions";
export type { PedigreeVersion, PedigreeVersionSummary, SaveVersionInput } from "./backend-client/versions";

export { getDashboardStats, getRecentActivity, clearActivityLog } from "./backend-client/dashboard";
export type { DashboardStats, ActivityItem } from "./backend-client/dashboard";

export { getPreferences, savePreferences } from "./backend-client/settings";
export type { Preferences } from "./backend-client/settings";

export {
  sharePedigree,
  importShared,
  relayShare,
  relayRevoke,
} from "./backend-client/sharing";
export type { ShareResult, ShareLinkResult, SharedPedigreeView } from "./backend-client/sharing";

export {
  backupDatabase,
  restoreDatabase,
  getSafetySnapshots,
  restoreSafetySnapshot,
  rotateEncryptionKey,
} from "./backend-client/backup";
export type { SafetySnapshot } from "./backend-client/backup";

// React Query hooks — canonical API for Pedigree PRO data access
export { useListProfiles, useCreateProfile, useDeleteProfile, useSwitchProfile, useUpdateProfile } from "./hooks/profiles";
export { useListPatients, useGetPatient, useCreatePatient, useUpdatePatient, useDeletePatient } from "./hooks/patients";
export {
  useListPedigrees,
  useGetPedigree,
  useCreatePedigree,
  useUpdatePedigree,
  useDeletePedigree,
  useExportPedigreePpro,
  useImportPedigreeNative,
} from "./hooks/pedigrees";
export { useListVersions, useSaveVersion, useRestoreVersion, useDeleteVersion } from "./hooks/versions";
export { useGetDashboardStats, useGetRecentActivity, useClearActivity } from "./hooks/dashboard";
export { useGetPreferences, useSavePreferences } from "./hooks/settings";
export { useSharePedigree, useImportShared, useGetSharedPedigree } from "./hooks/sharing";
export { useBackupDatabase, useRestoreDatabase, useRotateKey, useKeyStorageFallback } from "./hooks/backup";
export { queryKeys } from "./hooks/query-keys";

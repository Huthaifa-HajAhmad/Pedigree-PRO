// Pedigree PRO — Unified API Client (React Query Hooks + Direct Functions)

// Unified API adapter (Tauri desktop + browser standalone)
export { apiCall, detectApiMode, isTauriRuntime, getBackendInitError } from "./adapter";
export type { ApiMode, CommandName, IpcArgs, IpcContract, IpcResult } from "./adapter";
export { IPC_COMMAND_NAMES } from "./ipc-contract";
export { getShareFragment, rememberShareFragment } from "./share-fragment";
export { parseInviteLink, parseShareLink } from "./share-link";
export { createShareLink, revokeShareLink } from "./share-create";
export type { CreatedShareLink } from "./share-create";
export { colleagueCheckCode } from "./colleague-code";
export { inviteUrl, openInviteOf } from "./colleague-invites";
export type { ColleagueInvite, InviteReply } from "./colleague-invites";
export {
  useAcceptInvite,
  useCreateInvite,
  useDeleteColleague,
  useInvite,
  useInviteReplies,
  useListColleagues,
  useSaveColleague,
} from "./colleague-hooks";

// Direct API functions (for imperative calls, not React Query)
export {
  listProfiles,
  createProfile,
  switchProfile,
  deleteProfile,
  listPatients,
  getPatient,
  createPatient,
  updatePatient,
  deletePatient,
  listPedigrees,
  getPedigree,
  createPedigree,
  updatePedigree,
  deletePedigree,
  listVersions,
  saveVersion,
  restoreVersion,
  getDashboardStats,
  getRecentActivity,
  clearActivityLog,
  getPreferences,
  savePreferences,
  sharePedigree,
  logShareEvent,
  importPedigreeFromJson,
  relayShare,
  relayReceive,
  relayRevoke,
  exportPedigreePpro,
  importPedigreeNative,
  importPedigreeLegacy,
  backupDatabase,
  restoreDatabase,
  getSafetySnapshots,
  restoreSafetySnapshot,
  rotateEncryptionKey,
  storeProfilePrivateKey,
  getProfilePrivateKey,
  deleteProfilePrivateKey,
  listProfilePrivateKeys,
  wipeAllData,
  stopBrowserAutoSave,
  disableZoom,
  encryptDraft,
  decryptDraft,
  validatePproExport,
} from "./backend-client";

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
  RelayPayload,
  LegacyImportSummary,
  SafetySnapshot,
  PproExport,
} from "./backend-client";

// React Query hooks — canonical API for Pedigree PRO data access
export {
  useListProfiles,
  useCreateProfile,
  useDeleteProfile,
  useSwitchProfile,
  useUpdateProfile,
  useListPatients,
  useGetPatient,
  useCreatePatient,
  useUpdatePatient,
  useDeletePatient,
  useListPedigrees,
  useGetPedigree,
  useCreatePedigree,
  useUpdatePedigree,
  useDeletePedigree,
  useListVersions,
  useSaveVersion,
  useRestoreVersion,
  useDeleteVersion,
  useGetDashboardStats,
  useGetRecentActivity,
  useClearActivity,
  useGetPreferences,
  useSavePreferences,
  useExportPedigreePpro,
  useImportPedigreeNative,
  useImportPedigreeLegacy,
  useBackupDatabase,
  useRestoreDatabase,
  useRotateKey,
  queryKeys,
} from "./hooks";

export {
  useCreateShareLink,
  useRevokeShareLink,
  useOpenShareLink,
  useGetSharedPedigree,
  useImportShared,
} from "./share-hooks";
export type { Colleague, SharedPedigreeView } from "@workspace/browser-backend";

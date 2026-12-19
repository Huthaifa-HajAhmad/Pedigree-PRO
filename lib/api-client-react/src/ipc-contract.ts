/**
 * Pedigree PRO — Shared IPC Command Contract
 *
 * Single TypeScript source of truth for every command exposed across the
 * Tauri (`src-tauri/src/lib.rs`) and Browser (`@workspace/browser-backend`)
 * backends.
 */
import type * as BrowserBackend from "@workspace/browser-backend";

export interface IpcCommandDef<Args = undefined, Result = unknown> {
  args: Args;
  result: Result;
}

export interface IpcContract {
  // ─── Profiles & Key Material ─────────────────────────────────────────────
  create_profile: IpcCommandDef<
    | { display_name: string; role_label: string; public_key?: string }
    | { input: { display_name: string; role_label: string; public_key?: string } },
    BrowserBackend.LocalProfile
  >;
  list_profiles: IpcCommandDef<undefined, BrowserBackend.LocalProfile[]>;
  switch_profile: IpcCommandDef<{ profile_id: string }, BrowserBackend.LocalProfile>;
  update_profile: IpcCommandDef<{ id: string; display_name: string; role_label: string }, BrowserBackend.LocalProfile>;
  delete_profile: IpcCommandDef<{ profile_id: string }, void>;
  store_profile_key: IpcCommandDef<{ profile_id: string; private_key: string }, Promise<void>>;
  get_profile_key: IpcCommandDef<{ profile_id: string }, Promise<string>>;
  delete_profile_key: IpcCommandDef<{ profile_id: string }, Promise<void>>;
  list_profile_keys: IpcCommandDef<undefined, Promise<Array<{ profile_id: string; private_key: string }>>>;

  // ─── Patients ────────────────────────────────────────────────────────────
  list_patients: IpcCommandDef<{ search?: string } | undefined, BrowserBackend.Patient[]>;
  get_patient: IpcCommandDef<{ id: number }, BrowserBackend.Patient>;
  create_patient: IpcCommandDef<
    BrowserBackend.CreatePatientInput | { input: BrowserBackend.CreatePatientInput },
    BrowserBackend.Patient
  >;
  update_patient: IpcCommandDef<
    { id: number; input: Partial<BrowserBackend.CreatePatientInput> },
    BrowserBackend.Patient
  >;
  delete_patient: IpcCommandDef<{ id: number }, void>;

  // ─── Pedigrees ───────────────────────────────────────────────────────────
  list_pedigrees: IpcCommandDef<{ patient_id?: number; search?: string } | undefined, BrowserBackend.PedigreeSummary[]>;
  get_pedigree: IpcCommandDef<{ id: number }, BrowserBackend.Pedigree>;
  create_pedigree: IpcCommandDef<
    BrowserBackend.CreatePedigreeInput | { input: BrowserBackend.CreatePedigreeInput },
    BrowserBackend.Pedigree
  >;
  update_pedigree: IpcCommandDef<
    { id: number; input: Partial<BrowserBackend.CreatePedigreeInput> },
    BrowserBackend.Pedigree
  >;
  delete_pedigree: IpcCommandDef<{ id: number }, void>;

  // ─── Versions ────────────────────────────────────────────────────────────
  list_versions: IpcCommandDef<{ pedigree_id: number }, BrowserBackend.PedigreeVersion[]>;
  save_version: IpcCommandDef<
    { pedigree_id: number; input: BrowserBackend.SaveVersionInput },
    BrowserBackend.PedigreeVersion
  >;
  restore_version: IpcCommandDef<{ pedigree_id: number; version_id: number }, BrowserBackend.Pedigree>;
  delete_version: IpcCommandDef<{ pedigree_id: number; version_id: number }, { deleted: boolean }>;

  // ─── Import & Export ─────────────────────────────────────────────────────
  import_pedigree_native: IpcCommandDef<{ path: string; importer_key?: string }, Promise<BrowserBackend.Pedigree>>;
  import_pedigree_from_json: IpcCommandDef<
    { json_content: string; importer_key?: string },
    Promise<BrowserBackend.Pedigree>
  >;
  import_pedigree_legacy: IpcCommandDef<{ path: string }, BrowserBackend.LegacyImportSummary>;
  export_pedigree_ppro: IpcCommandDef<{ pedigree_id: number; exporter_key: string }, string>;

  // ─── Database Management ─────────────────────────────────────────────────
  backup_database: IpcCommandDef<{ passphrase?: string } | undefined, Promise<string>>;
  restore_database: IpcCommandDef<
    { backup_data: string; passphrase?: string } | { backup_path: string },
    Promise<void>
  >;
  get_safety_snapshots: IpcCommandDef<undefined, Promise<BrowserBackend.SafetySnapshot[]>>;
  restore_safety_snapshot: IpcCommandDef<{ snapshot_id: string }, Promise<void>>;
  rotate_key: IpcCommandDef<undefined, Promise<void>>;
  wipe_all_data: IpcCommandDef<undefined, Promise<void>>;

  // ─── Sharing ─────────────────────────────────────────────────────────────
  share_pedigree: IpcCommandDef<
    { pedigree_id: number; exporter_key: string; sender_name?: string; include_versions?: boolean },
    string
  >;
  log_share_event: IpcCommandDef<BrowserBackend.ShareEventInput, Promise<void>>;
  relay_share: IpcCommandDef<
    { ciphertext: string; encrypted_key: string; ttl_hours?: number },
    Promise<BrowserBackend.ShareResult>
  >;
  relay_receive: IpcCommandDef<{ share_token: string }, Promise<{ ciphertext: string; encrypted_key: string }>>;
  relay_revoke: IpcCommandDef<{ share_token: string; revoke_token?: string }, Promise<void>>;
  relay_reply: IpcCommandDef<{ share_token: string; ciphertext: string }, Promise<void>>;
  relay_read_reply: IpcCommandDef<{ share_token: string; revoke_token: string }, Promise<string | null>>;

  // ─── Colleagues ──────────────────────────────────────────────────────────
  list_colleagues: IpcCommandDef<undefined, BrowserBackend.Colleague[]>;
  save_colleague: IpcCommandDef<{ input: BrowserBackend.SaveColleagueInput }, Promise<BrowserBackend.Colleague>>;
  delete_colleague: IpcCommandDef<{ id: number }, Promise<void>>;

  import_shared: IpcCommandDef<
    { share_token: string; fallback_token?: string; importer_key?: string },
    Promise<BrowserBackend.Pedigree | { ciphertext: string; encrypted_key: string }>
  >;

  // ─── Dashboard & Audit ───────────────────────────────────────────────────
  get_dashboard_stats: IpcCommandDef<undefined, BrowserBackend.DashboardStats>;
  get_recent_activity: IpcCommandDef<{ limit?: number } | undefined, BrowserBackend.ActivityItem[]>;
  clear_activity_log: IpcCommandDef<undefined, Promise<void>>;

  // ─── Preferences & WebView ───────────────────────────────────────────────
  get_preferences: IpcCommandDef<undefined, BrowserBackend.Preferences>;
  save_preferences: IpcCommandDef<{ theme: string }, BrowserBackend.Preferences>;
  disable_zoom: IpcCommandDef<undefined, void>;
}

export type CommandName = keyof IpcContract;
export type IpcArgs<K extends CommandName> = IpcContract[K]["args"];
export type IpcResult<K extends CommandName> = Awaited<IpcContract[K]["result"]>;

const COMMAND_NAME_SET: Record<CommandName, true> = {
  create_profile: true,
  list_profiles: true,
  switch_profile: true,
  update_profile: true,
  delete_profile: true,
  store_profile_key: true,
  get_profile_key: true,
  delete_profile_key: true,
  list_profile_keys: true,
  list_patients: true,
  get_patient: true,
  create_patient: true,
  update_patient: true,
  delete_patient: true,
  list_pedigrees: true,
  get_pedigree: true,
  create_pedigree: true,
  update_pedigree: true,
  delete_pedigree: true,
  list_versions: true,
  save_version: true,
  restore_version: true,
  delete_version: true,
  import_pedigree_native: true,
  import_pedigree_from_json: true,
  import_pedigree_legacy: true,
  export_pedigree_ppro: true,
  backup_database: true,
  restore_database: true,
  get_safety_snapshots: true,
  restore_safety_snapshot: true,
  rotate_key: true,
  wipe_all_data: true,
  share_pedigree: true,
  log_share_event: true,
  relay_share: true,
  relay_receive: true,
  relay_revoke: true,
  relay_reply: true,
  relay_read_reply: true,
  list_colleagues: true,
  save_colleague: true,
  delete_colleague: true,
  import_shared: true,
  get_dashboard_stats: true,
  get_recent_activity: true,
  clear_activity_log: true,
  get_preferences: true,
  save_preferences: true,
  disable_zoom: true,
};

export const IPC_COMMAND_NAMES = Object.keys(COMMAND_NAME_SET) as CommandName[];

// Pedigree PRO — Command Table
//
// The Tauri commands the frontend can call. A command must be listed here to be callable
// from the web view, so this list is the app's full IPC surface.

use crate::{commands, export, profile_signing};

/// The handler for every registered command, in the order they are listed.
pub fn command_handler() -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        // ─── Profiles & OS Keychain ───────────────────────
        commands::profiles::create_profile,
        commands::profiles::list_profiles,
        commands::profiles::switch_profile,
        commands::profiles::update_profile,
        commands::profiles::delete_profile,
        commands::profiles::export_profile,
        commands::profiles::import_profile,
        commands::profiles::delete_profile_key,
        profile_signing::sign_canvas_hash,
        commands::maintenance::get_key_storage_fallback,
        // ─── Patients ─────────────────────────────────────
        commands::patients::list_patients,
        commands::patients::get_patient,
        commands::patients::create_patient,
        commands::patients::update_patient,
        commands::patients::delete_patient,
        // ─── Pedigrees ────────────────────────────────────
        commands::pedigree_list::list_pedigrees,
        commands::pedigrees::get_pedigree,
        commands::pedigrees::create_pedigree,
        commands::pedigrees::update_pedigree,
        commands::pedigrees::delete_pedigree,
        // ─── Versions ─────────────────────────────────────
        commands::versions::list_versions,
        commands::versions::get_version,
        commands::versions::save_version,
        commands::versions::restore_version,
        commands::versions::delete_version,
        // ─── Import (Native .ppro) ────────────────────────
        commands::imports::import_pedigree_native,
        commands::imports::import_pedigree_from_json,
        // ─── Export ────────────────────────────────────────
        export::export_pedigree_ppro,
        // ─── Database Management ──────────────────────────
        commands::backup::backup_database,
        commands::backup::restore_database,
        commands::backup::get_safety_snapshots,
        commands::backup::restore_safety_snapshot,
        commands::maintenance::rotate_key,
        commands::startup::get_startup_error,
        commands::startup::retry_database_open,
        commands::startup::start_over_database,
        commands::maintenance::wipe_all_data,
        // ─── Sharing ──────────────────────────────────────
        commands::sharing::share_pedigree,
        commands::sharing::relay_share,
        commands::sharing::relay_revoke,
        commands::sharing::import_shared,
        commands::sharing::decode_shared_pedigree,
        // ─── Dashboard ────────────────────────────────────
        commands::dashboard::get_dashboard_stats,
        commands::dashboard::get_recent_activity,
        commands::dashboard::clear_activity_log,
        // ─── Preferences ──────────────────────────────────
        commands::preferences::get_preferences,
        commands::preferences::save_preferences,
        // ─── WebView ───────────────────────────────────────
        commands::webview::disable_zoom,
    ]
}

// Pedigree PRO — Library Root
//
// ─── Tauri Command Registration ───────────────────────────────────
//   db.rs             — Local database with SQLCipher-compatible encryption
//   commands.rs       — Tauri IPC Command Handlers
//   export.rs         — Encrypted Export (Ed25519 + AES-256-GCM)
//   signatures.rs     — Ed25519 Keypair Generation & Signature Verification
//   relay.rs          — Zero-Knowledge Relay Client (libsodium sealed box)
//   relay_replies.rs  — Replies to colleague invites on the relay
//   colleagues.rs     — Saved colleagues and their sharing keys
//   share.rs          — Share Link Contents & Share Log
//   import_native.rs  — Native .ppro Import (same format as export)
//   import_legacy.rs  — Legacy SQLite migration

mod colleagues;
mod commands;
mod db;
mod export;
mod import_common;
mod import_legacy;
mod import_native;
mod relay;
mod relay_replies;
mod share;
mod signatures;

use std::sync::Mutex;
use tauri::Manager;

/// Shared application state accessible from all Tauri command handlers.
pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
}

#[cfg(target_os = "windows")]
pub fn configure_webview_zoom(win: &tauri::WebviewWindow) {
    let _ = win.with_webview(|webview| {
        let controller = webview.controller();
        if let Ok(core) = unsafe { controller.CoreWebView2() } {
            if let Ok(settings) = unsafe { core.Settings() } {
                let _ = unsafe { settings.SetIsZoomControlEnabled(false) };
            }
        }
    });
}

#[cfg(not(target_os = "windows"))]
pub fn configure_webview_zoom(_win: &tauri::WebviewWindow) {}

/// Runs the Tauri application.
/// Called from main.rs.
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let conn = db::init_db(&handle)?;
            app.manage(AppState {
                db: Mutex::new(conn),
            });

            // Try immediately (may fail if WebView2 not ready yet)
            if let Some(win) = app.get_webview_window("main") {
                configure_webview_zoom(&win);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // ─── Profiles & OS Keychain ───────────────────────
            commands::create_profile,
            commands::list_profiles,
            commands::switch_profile,
            commands::update_profile,
            commands::delete_profile,
            commands::store_profile_key,
            commands::get_profile_key,
            commands::delete_profile_key,
            commands::list_profile_keys,
            // ─── Patients ─────────────────────────────────────
            commands::list_patients,
            commands::get_patient,
            commands::create_patient,
            commands::update_patient,
            commands::delete_patient,
            // ─── Pedigrees ────────────────────────────────────
            commands::list_pedigrees,
            commands::get_pedigree,
            commands::create_pedigree,
            commands::update_pedigree,
            commands::delete_pedigree,
            // ─── Versions ─────────────────────────────────────
            commands::list_versions,
            commands::save_version,
            commands::restore_version,
            commands::delete_version,
            // ─── Import (Native .ppro) ────────────────────────
            commands::import_pedigree_native,
            commands::import_pedigree_from_json,
            // ─── Import (Legacy HaploPainter) ─────────────────
            commands::import_pedigree_legacy,
            // ─── Export ────────────────────────────────────────
            export::export_pedigree_ppro,
            // ─── Database Management ──────────────────────────
            commands::backup_database,
            commands::restore_database,
            commands::get_safety_snapshots,
            commands::restore_safety_snapshot,
            commands::rotate_key,
            commands::wipe_all_data,
            // ─── Sharing ──────────────────────────────────────
            share::share_pedigree,
            share::log_share_event,
            commands::relay_share,
            commands::relay_receive,
            commands::relay_revoke,
            relay_replies::relay_reply,
            relay_replies::relay_read_reply,
            // ─── Colleagues ───────────────────────────────────
            colleagues::list_colleagues,
            colleagues::save_colleague,
            colleagues::delete_colleague,
            commands::import_shared,
            // ─── Dashboard ────────────────────────────────────
            commands::get_dashboard_stats,
            commands::get_recent_activity,
            commands::clear_activity_log,
            // ─── Preferences ──────────────────────────────────
            commands::get_preferences,
            commands::save_preferences,
            // ─── WebView ───────────────────────────────────────
            commands::disable_zoom,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Pedigree PRO");
}

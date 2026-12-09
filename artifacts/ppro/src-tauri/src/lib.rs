// Pedigree PRO — Library Root
//
// ─── Tauri Command Registration ───────────────────────────────────
//   db/               — Local database with SQLCipher-compatible encryption
//   commands/         — Tauri IPC Command Handlers
//   export.rs         — Encrypted Export (Ed25519 + AES-256-GCM)
//   signatures.rs     — Ed25519 Keypair Generation & Signature Verification
//   relay.rs          — Zero-Knowledge Relay Client (libsodium sealed box)
//   import_native.rs  — Native .ppro Import (same format as export)

mod commands;
mod db;
mod export;
mod import_common;
mod import_native;
mod ipc_handler;
mod key_file;
mod path_guard;
mod ppro_format;
mod profile_key_reads;
mod profile_key_store;
mod profile_signing;
mod records;
mod relay;
mod share_crypto;
mod share_link;
mod signatures;
mod versions;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};
use tauri::Manager;

/// The one message every database command returns after a restore could not reopen the database.
pub const DB_UNAVAILABLE_MESSAGE: &str =
    "The database could not be reopened after the restore. Restart Pedigree PRO.";

/// Shared application state accessible from all Tauri command handlers.
pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
    /// Set when the database could not be opened, at startup or after a restore. The session
    /// then holds only an empty placeholder connection, so commands must stop before they use it.
    pub db_unavailable: AtomicBool,
    /// Why the database is unavailable, until a later open succeeds. The recovery screen reads it.
    pub startup_error: Mutex<Option<db::init::StartupError>>,
}

/// An empty in-memory database that refuses writes. The session holds it while no real database is open.
pub fn placeholder_connection() -> Result<rusqlite::Connection, String> {
    let conn = rusqlite::Connection::open_in_memory().map_err(|e| e.to_string())?;
    conn.execute_batch("PRAGMA query_only = ON;")
        .map_err(|e| e.to_string())?;
    Ok(conn)
}

impl AppState {
    /// Builds the session state from the startup result. A failed start keeps the app running,
    /// with the placeholder and the error, so that the recovery screen can be shown.
    pub fn from_startup(
        opened: Result<rusqlite::Connection, db::init::StartupError>,
    ) -> Result<Self, String> {
        match opened {
            Ok(conn) => Ok(Self {
                db: Mutex::new(conn),
                db_unavailable: AtomicBool::new(false),
                startup_error: Mutex::new(None),
            }),
            Err(error) => Ok(Self {
                db: Mutex::new(placeholder_connection()?),
                db_unavailable: AtomicBool::new(true),
                startup_error: Mutex::new(Some(error)),
            }),
        }
    }

    /// Records that the database is available again, after a successful open.
    pub fn mark_available(&self) {
        self.db_unavailable.store(false, Ordering::SeqCst);
        *self.startup_error.lock().unwrap_or_else(PoisonError::into_inner) = None;
    }

    /// Records that the database could not be opened, and why.
    pub fn mark_unavailable(&self, error: db::init::StartupError) {
        self.db_unavailable.store(true, Ordering::SeqCst);
        *self.startup_error.lock().unwrap_or_else(PoisonError::into_inner) = Some(error);
    }

    /// The reason the database is unavailable, or None when it is open.
    pub fn startup_error(&self) -> Option<db::init::StartupError> {
        self.startup_error
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// The database lock for code that takes the mutex itself. Stops early after a failed restore.
    pub fn db_mutex(&self) -> Result<&Mutex<rusqlite::Connection>, String> {
        if self.db_unavailable.load(Ordering::SeqCst) {
            return Err(DB_UNAVAILABLE_MESSAGE.to_string());
        }
        Ok(&self.db)
    }

    /// Takes the database connection for a command. Commands use this instead of locking
    /// `db` directly, so a failed restore is reported the same way everywhere.
    pub fn lock_db(&self) -> Result<MutexGuard<'_, rusqlite::Connection>, String> {
        self.db_mutex()?.lock().map_err(|e| e.to_string())
    }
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
        .setup(setup_app)
        .invoke_handler(ipc_handler::command_handler())
        .run(tauri::generate_context!())
        .expect("error while running Pedigree PRO");
}

/// Opens the database when the app starts and records the result in the app state. A failed
/// start still opens the window, so that the recovery screen can show the error.
fn setup_app(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let handle = app.handle().clone();
    app.manage(AppState::from_startup(db::init::init_db(&handle, false))?);

    // Try immediately (may fail if WebView2 not ready yet)
    if let Some(win) = app.get_webview_window("main") {
        configure_webview_zoom(&win);
    }

    Ok(())
}

#[cfg(test)]
mod app_state_tests {
    use super::*;
    use rusqlite::Connection;
    use std::sync::atomic::AtomicBool;

    fn state(db_unavailable: bool) -> AppState {
        AppState {
            db: Mutex::new(Connection::open_in_memory().unwrap()),
            db_unavailable: AtomicBool::new(db_unavailable),
            startup_error: Mutex::new(None),
        }
    }

    fn quarantined_error() -> db::init::StartupError {
        db::init::StartupError::open_failed("The database could not be opened.".to_string())
    }

    #[test]
    fn a_failed_startup_keeps_the_app_running_and_the_error_readable() {
        let state = AppState::from_startup(Err(quarantined_error())).unwrap();

        assert_eq!(state.lock_db().err().as_deref(), Some(DB_UNAVAILABLE_MESSAGE));
        assert_eq!(state.startup_error().map(|e| e.message), Some("The database could not be opened.".to_string()));
    }

    #[test]
    fn a_successful_startup_has_no_startup_error() {
        let state = AppState::from_startup(Ok(Connection::open_in_memory().unwrap())).unwrap();

        assert!(state.lock_db().is_ok());
        assert!(state.startup_error().is_none());
    }

    #[test]
    fn a_successful_open_after_a_failed_start_clears_the_error() {
        let state = AppState::from_startup(Err(quarantined_error())).unwrap();

        state.mark_available();

        assert!(state.lock_db().is_ok());
        assert!(state.startup_error().is_none());
    }

    #[test]
    fn commands_get_the_connection_while_the_database_is_available() {
        assert!(state(false).lock_db().is_ok());
        assert!(state(false).db_mutex().is_ok());
    }

    #[test]
    fn every_command_gets_one_friendly_error_after_a_failed_reopen() {
        let state = state(true);

        assert_eq!(state.lock_db().err().as_deref(), Some(DB_UNAVAILABLE_MESSAGE));
        assert_eq!(state.db_mutex().err().as_deref(), Some(DB_UNAVAILABLE_MESSAGE));
    }

    #[test]
    fn the_friendly_error_tells_the_user_to_restart() {
        assert!(DB_UNAVAILABLE_MESSAGE.contains("Restart Pedigree PRO"));
        assert!(!DB_UNAVAILABLE_MESSAGE.contains("SQLite"));
    }
}

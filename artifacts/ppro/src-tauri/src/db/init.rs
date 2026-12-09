// Opens the encrypted database at startup. If the first key fails, it tries the other key store.
// A database that still cannot be read is moved to a quarantine folder. While a quarantined
// database exists, a new empty database is not created unless the person starts over.
use super::device::{get_or_create_device_id, persist_device_id};
use super::key_recovery::{discard_pending_key, move_unreadable_key_aside, open_with_alternate_secret};
use super::key_storage::{derive_key, get_or_create_master_secret, KEY_FILE, PENDING_KEY_FILE};
use super::keychain::{read_os_keychain, write_os_keychain, Keychain};
use super::migrations::run_migrations;
use rusqlite::Connection;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Why the database could not be opened at startup. The recovery screen shows it.
#[derive(Debug, Clone, serde::Serialize)]
pub struct StartupError {
    /// "quarantined" when the database was moved to a safe folder, otherwise "open_failed".
    pub kind: &'static str,
    pub message: String,
    /// The safe folder that holds the moved database, when there is one.
    pub quarantine_dir: Option<String>,
}

impl StartupError {
    pub fn open_failed(message: String) -> Self {
        Self {
            kind: "open_failed",
            message,
            quarantine_dir: None,
        }
    }

    fn quarantined(quarantine_dir: &Path) -> Self {
        Self {
            kind: "quarantined",
            message: format!(
                "Existing files have been safely quarantined to {}.",
                quarantine_dir.display()
            ),
            quarantine_dir: Some(quarantine_dir.display().to_string()),
        }
    }
}

impl From<String> for StartupError {
    fn from(message: String) -> Self {
        Self::open_failed(message)
    }
}

impl From<StartupError> for String {
    fn from(error: StartupError) -> Self {
        error.message
    }
}

impl std::fmt::Display for StartupError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

/// Opens the database in the app data folder. `allow_new_database` lets an empty database be
/// created when the old one is missing; startup and retry pass false.
pub fn init_db(app: &AppHandle, allow_new_database: bool) -> Result<Connection, StartupError> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    open_database_in(&app_dir, allow_new_database)
}

/// Starts with an empty database after a failed start. The old database file, if any, is
/// moved to quarantine first. Nothing is deleted.
pub fn start_over(app: &AppHandle) -> Result<Connection, StartupError> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    move_database_aside(&app_dir)?;
    move_unreadable_key_aside(&app_dir)?;
    open_database_in(&app_dir, true)
}

/// Opens the database stored in `app_dir`. Creates the master secret only on first run.
fn open_database_in(app_dir: &Path, allow_new_database: bool) -> Result<Connection, StartupError> {
    fs::create_dir_all(app_dir).map_err(|e| format!("Failed to create app data dir: {}", e))?;

    let db_path = app_dir.join("data.db");
    let key_path = app_dir.join(KEY_FILE);
    let db_exists = db_path.exists();

    if !db_exists && !allow_new_database {
        if let Some(quarantine_dir) = latest_quarantine_dir(app_dir) {
            return Err(StartupError::quarantined(&quarantine_dir));
        }
    }

    // Get the master secret. A new one is made only when there is no database yet.
    let master_secret = get_or_create_master_secret(&key_path, db_exists)?;
    let keychain = Keychain { current: read_os_keychain(), write: &write_os_keychain };
    open_with_secret(app_dir, &master_secret, &keychain)
}

/// Opens the database in `app_dir` with the master secret. When that secret does not open it,
/// the other stored secrets are tried. A database that no secret opens is quarantined.
pub(super) fn open_with_secret(
    app_dir: &Path,
    master_secret: &[u8],
    keychain: &Keychain,
) -> Result<Connection, StartupError> {
    let db_path = app_dir.join("data.db");
    let key_path = app_dir.join(KEY_FILE);
    let pending_path = app_dir.join(PENDING_KEY_FILE);
    let db_exists = db_path.exists();
    let device_id = get_or_create_device_id(&db_path)?;

    let derived_key = derive_key(master_secret, &device_id);
    let mut conn = ppro_database::open_encrypted(&db_path, &derived_key)
        .map_err(|e| format!("Failed to open database: {}", e))?;

    let mut integrity_ok = passes_integrity_check(&conn);
    if integrity_ok && db_exists {
        // This secret opens the database, so the database was not re-keyed with the pending
        // secret. The pending file is out of date and is removed.
        discard_pending_key(&pending_path);
    }

    // The keychain and the legacy key file can disagree — for example after
    // restoring data onto a machine whose keychain still holds secrets from a
    // different install. Before quarantining a database that is perfectly
    // readable, retry with the other stored secrets and heal the primary store
    // so the next launch reads the working one.
    if !integrity_ok && db_exists {
        if let Some(alternate_conn) = open_with_alternate_secret(app_dir, master_secret, &device_id, keychain) {
            conn = alternate_conn;
            integrity_ok = true;
        }
    }

    if !integrity_ok {
        if !db_exists {
            return Err(format!("Database failed to open or initialize at {}.", db_path.display()).into());
        }
        drop(conn);
        let quarantine_dir = quarantine_database(app_dir, &db_path, &key_path);
        return Err(StartupError::quarantined(&quarantine_dir));
    }

    prepare_connection(&conn, &device_id)?;

    Ok(conn)
}

/// Runs the schema migrations, turns on WAL mode and foreign keys, and records the device id.
fn prepare_connection(conn: &Connection, device_id: &str) -> Result<(), String> {
    run_migrations(conn)?;

    conn.execute_batch("PRAGMA journal_mode=WAL;")
        .map_err(|e| format!("Failed to set WAL mode: {}", e))?;

    conn.execute_batch("PRAGMA foreign_keys=ON;")
        .map_err(|e| format!("Failed to enable foreign keys: {}", e))?;

    persist_device_id(conn, device_id)
}

/// Moves an existing database file and its side files into a new quarantine folder, so that
/// a new database can start. Fails if the file is still in place afterwards.
fn move_database_aside(app_dir: &Path) -> Result<(), String> {
    let db_path = app_dir.join("data.db");
    if !db_path.exists() {
        return Ok(());
    }
    quarantine_database(app_dir, &db_path, &app_dir.join(KEY_FILE));
    if db_path.exists() {
        return Err("The old database could not be moved aside, so it was left in place.".to_string());
    }
    Ok(())
}

/// The newest folder inside the quarantine folder, if there is one.
fn latest_quarantine_dir(app_dir: &Path) -> Option<PathBuf> {
    let entries = fs::read_dir(app_dir.join("quarantine")).ok()?;
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_dir())
        .max()
}

/// True when the database opens and its schema can be read.
pub(super) fn passes_integrity_check(conn: &Connection) -> bool {
    conn.execute_batch("SELECT count(*) FROM sqlite_master;").is_ok()
}

/// Moves an unreadable database and its side files into a new `quarantine` folder, with a
/// copy of the key file. The caller must close its connection first. Returns that folder.
fn quarantine_database(app_dir: &Path, db_path: &Path, key_path: &Path) -> PathBuf {
    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let quarantine_dir = app_dir.join("quarantine").join(format!("corrupt_{}", timestamp));
    let _ = fs::create_dir_all(&quarantine_dir);
    eprintln!(
        "WARNING: Database at {} failed integrity check (key mismatch or corruption). Quarantining to {}.",
        db_path.display(),
        quarantine_dir.display()
    );
    let _ = fs::rename(db_path, quarantine_dir.join("data.db"));
    let wal_path = db_path.with_extension("db-wal");
    if wal_path.exists() {
        let _ = fs::rename(&wal_path, quarantine_dir.join("data.db-wal"));
    }
    let shm_path = db_path.with_extension("db-shm");
    if shm_path.exists() {
        let _ = fs::rename(&shm_path, quarantine_dir.join("data.db-shm"));
    }
    if key_path.exists() {
        let _ = fs::copy(key_path, quarantine_dir.join(KEY_FILE));
    }
    quarantine_dir
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::test_support::scratch_dir;

    fn quarantine_folder(app_dir: &Path, name: &str) -> PathBuf {
        let dir = app_dir.join("quarantine").join(name);
        fs::create_dir_all(&dir).expect("create quarantine folder");
        dir
    }

    #[test]
    fn a_quarantined_database_blocks_an_empty_replacement() {
        let app_dir = scratch_dir();
        let moved_to = quarantine_folder(&app_dir, "corrupt_20260101_000000");

        let error = open_database_in(&app_dir, false).expect_err("a missing database must not be replaced");

        assert_eq!(error.kind, "quarantined");
        assert_eq!(error.quarantine_dir.as_deref(), Some(moved_to.display().to_string().as_str()));
        assert!(!app_dir.join("data.db").exists(), "no empty database may be created");
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn the_newest_quarantine_folder_is_the_one_reported() {
        let app_dir = scratch_dir();
        quarantine_folder(&app_dir, "corrupt_20260101_000000");
        let newest = quarantine_folder(&app_dir, "corrupt_20260202_000000");

        assert_eq!(latest_quarantine_dir(&app_dir), Some(newest));
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn moving_the_old_database_aside_keeps_its_files_in_quarantine() {
        let app_dir = scratch_dir();
        fs::write(app_dir.join("data.db"), b"old database").expect("write database");
        fs::write(app_dir.join("data.db-wal"), b"old wal").expect("write wal");

        move_database_aside(&app_dir).expect("move aside");

        assert!(!app_dir.join("data.db").exists());
        let folder = latest_quarantine_dir(&app_dir).expect("a quarantine folder");
        assert_eq!(fs::read(folder.join("data.db")).expect("moved database"), b"old database");
        assert_eq!(fs::read(folder.join("data.db-wal")).expect("moved wal"), b"old wal");
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn moving_aside_does_nothing_when_there_is_no_database() {
        let app_dir = scratch_dir();

        move_database_aside(&app_dir).expect("nothing to move");

        assert!(latest_quarantine_dir(&app_dir).is_none());
        fs::remove_dir_all(&app_dir).ok();
    }
}

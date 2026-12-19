// Pedigree PRO — Database Initialization (SQLCipher-compatible encryption)
use rusqlite::Connection;
use sha2::Sha256;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::AppHandle;

use pbkdf2::pbkdf2_hmac;
use sha2::Sha512;

use base64::Engine;
use sha2::Digest;
use tauri::Manager;

/// PBKDF2 iteration count per ADR-003 §3.2.1.
const PBKDF2_ITERATIONS: u32 = 256_000;
const KEY_LEN: usize = 32;
const KEY_FILE: &str = "data.key";
const PENDING_KEY_FILE: &str = "data.key.pending";

/// Writes a key file atomically via a temporary sibling file and rename so a crash mid-write
/// never leaves a half-written key file on disk.
fn write_key_file_atomic(path: &Path, contents: &str) -> Result<(), String> {
    use std::io::Write;
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(KEY_FILE);
    let tmp_path = path.with_file_name(format!("{}.{}.tmp", file_name, std::process::id()));
    let mut file = fs::File::create(&tmp_path).map_err(|e| {
        format!(
            "Failed to create temp key file {}: {}",
            tmp_path.display(),
            e
        )
    })?;
    file.write_all(contents.as_bytes())
        .and_then(|_| file.sync_all())
        .map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            format!(
                "Failed to write temp key file {}: {}",
                tmp_path.display(),
                e
            )
        })?;
    drop(file);
    fs::rename(&tmp_path, path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!(
            "Failed to move key file into place {}: {}",
            path.display(),
            e
        )
    })
}

fn derive_key_bytes(secret: &[u8], device_id: &str) -> [u8; KEY_LEN] {
    let mut key = [0u8; KEY_LEN];
    pbkdf2_hmac::<Sha512>(secret, device_id.as_bytes(), PBKDF2_ITERATIONS, &mut key);
    key
}

fn discard_pending_key(pending_path: &Path) {
    let _ = fs::remove_file(pending_path);
}

fn save_master_secret(secret_b64: &str, key_path: &Path) -> Result<(), String> {
    let service = "org.pedigreepro.app";
    let username = "db_master_secret";
    let mut keychain_saved = false;
    if let Ok(entry) = keyring::Entry::new(service, username) {
        if entry.set_password(secret_b64).is_ok() {
            keychain_saved = true;
        } else {
            eprintln!("WARNING: Failed to update master secret in OS keychain.");
        }
    }
    if !keychain_saved {
        eprintln!("WARNING: Falling back to file storage for master secret.");
        write_key_file_atomic(key_path, secret_b64)?;
    } else if key_path.exists() {
        let _ = fs::remove_file(key_path);
    }
    Ok(())
}

pub fn init_db(app: &AppHandle) -> Result<Connection, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    fs::create_dir_all(&app_dir).map_err(|e| format!("Failed to create app data dir: {}", e))?;

    let db_path = app_dir.join("data.db");
    let key_path = app_dir.join(KEY_FILE);
    let pending_path = app_dir.join(PENDING_KEY_FILE);
    let db_exists = db_path.exists();

    // Get or generate master secret (never mint a fresh key while an encrypted database exists)
    let master_secret = get_or_create_master_secret(&key_path, &pending_path, db_exists)?;
    let device_id = get_or_create_device_id(&db_path, db_exists)?;

    let derived_key = derive_key_bytes(&master_secret, &device_id);
    let mut conn = Some(
        ppro_database::open_encrypted(&db_path, &derived_key)
            .map_err(|e| format!("Failed to open database: {}", e))?,
    );

    let mut integrity_ok = conn.as_ref().is_some_and(|c| {
        c.execute_batch("SELECT count(*) FROM sqlite_master;")
            .is_ok()
    });

    // The keychain, legacy key file, and crash-safe pending key file can disagree
    // (for example after an interrupted key rotation or restoring data onto another
    // machine). Before quarantining a readable database, retry with each alternate
    // stored secret and heal the primary store so future launches use the working key.
    if !integrity_ok && db_exists {
        for alternate in alternate_master_secrets(&master_secret, &key_path, &pending_path) {
            drop(conn.take());
            let alternate_key = derive_key_bytes(&alternate, &device_id);
            if let Ok(alternate_conn) = ppro_database::open_encrypted(&db_path, &alternate_key) {
                if alternate_conn
                    .execute_batch("SELECT count(*) FROM sqlite_master;")
                    .is_ok()
                {
                    let alternate_b64 =
                        base64::engine::general_purpose::STANDARD.encode(&alternate);
                    if save_master_secret(&alternate_b64, &key_path).is_ok() {
                        discard_pending_key(&pending_path);
                    }
                    conn = Some(alternate_conn);
                    integrity_ok = true;
                    break;
                }
                drop(alternate_conn);
            }
        }
    } else if integrity_ok && pending_path.exists() {
        // Primary secret opened the database cleanly; any leftover pending key is stale.
        discard_pending_key(&pending_path);
    }

    if !integrity_ok {
        if db_exists {
            let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
            let quarantine_dir = app_dir
                .join("quarantine")
                .join(format!("corrupt_{}", timestamp));
            let _ = fs::create_dir_all(&quarantine_dir);
            eprintln!(
                "WARNING: Database at {} failed integrity check (key mismatch or corruption). Quarantining to {}.",
                db_path.display(),
                quarantine_dir.display()
            );
            drop(conn.take());
            let _ = fs::rename(&db_path, quarantine_dir.join("data.db"));
            let wal_path = db_path.with_extension("db-wal");
            if wal_path.exists() {
                let _ = fs::rename(&wal_path, quarantine_dir.join("data.db-wal"));
            }
            let shm_path = db_path.with_extension("db-shm");
            if shm_path.exists() {
                let _ = fs::rename(&shm_path, quarantine_dir.join("data.db-shm"));
            }
            if key_path.exists() {
                let _ = fs::copy(&key_path, quarantine_dir.join(KEY_FILE));
            }
            return Err(format!(
                "Database failed integrity check (possible key mismatch or corruption). Existing files have been safely quarantined to {}. Please restore from backup or contact support.",
                quarantine_dir.display()
            ));
        }
        return Err(format!(
            "Database failed to open or initialize at {}.",
            db_path.display()
        ));
    }

    let conn = conn.ok_or_else(|| "Database connection unavailable".to_string())?;

    run_migrations(&conn)?;

    conn.execute_batch("PRAGMA journal_mode=WAL;")
        .map_err(|e| format!("Failed to set WAL mode: {}", e))?;

    conn.execute_batch("PRAGMA cache_size=-16000;")
        .map_err(|e| format!("Failed to set SQLite cache size: {}", e))?;

    conn.execute_batch("PRAGMA foreign_keys=ON;")
        .map_err(|e| format!("Failed to enable foreign keys: {}", e))?;

    persist_device_id(&conn, &device_id)?;

    Ok(conn)
}

/// Reads the master secret without ever generating one.
///
/// Verification paths (validating a backup, deriving the key for a backup that is
/// about to be written) must not silently mint a new secret: that would both hide
/// the real problem and make an unreadable file look freshly provisioned.
fn read_master_secret(key_path: &PathBuf) -> Result<Vec<u8>, String> {
    use keyring::Entry;

    if let Ok(entry) = Entry::new("org.pedigreepro.app", "db_master_secret") {
        if let Ok(secret_b64) = entry.get_password() {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                return Ok(decoded);
            }
        }
    }
    if let Ok(secret_b64) = fs::read_to_string(key_path) {
        if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim()) {
            return Ok(decoded);
        }
    }
    Err("No database encryption key is available on this device".to_string())
}

/// Derives the SQLCipher key for a database in `app_dir`, using the same salt
/// `init_db` derives.
fn derive_device_key(app_dir: &std::path::Path) -> Result<[u8; KEY_LEN], String> {
    let master_secret = read_master_secret(&app_dir.join(KEY_FILE))?;
    let device_id = get_or_create_device_id(&app_dir.join("data.db"), true)?;
    let mut derived_key = [0u8; KEY_LEN];
    pbkdf2_hmac::<Sha512>(
        &master_secret,
        device_id.as_bytes(),
        PBKDF2_ITERATIONS,
        &mut derived_key,
    );
    Ok(derived_key)
}

/// Opens a backup with `key` and confirms it holds a readable SQLite schema.
fn backup_opens_with(path: &std::path::Path, key: &[u8; KEY_LEN]) -> Result<(), String> {
    let conn = ppro_database::open_encrypted(path, key)
        .map_err(|e| format!("failed to open backup: {}", e))?;
    conn.query_row("SELECT count(*) FROM sqlite_master;", [], |row| {
        row.get::<_, i64>(0)
    })
    .map(|_| ())
    .map_err(|e| format!("failed decryption or integrity check: {}", e))
}

fn get_or_create_master_secret(
    key_path: &Path,
    pending_path: &Path,
    db_exists: bool,
) -> Result<Vec<u8>, String> {
    use keyring::Entry;

    let service = "org.pedigreepro.app";
    let username = "db_master_secret";

    // 1. Try to read from OS keychain
    if let Ok(entry) = Entry::new(service, username) {
        if let Ok(secret_b64) = entry.get_password() {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                return Ok(decoded);
            }
        }
    }

    // 2. Fall back: check if legacy key file exists on disk
    if key_path.exists() {
        if let Ok(secret_b64) = fs::read_to_string(key_path) {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                // Try to migrate to keyring for future launches
                if let Ok(entry) = Entry::new(service, username) {
                    let _ = entry.set_password(secret_b64.trim());
                }
                return Ok(decoded);
            }
        }
    }

    // 3. Check pending rotation key file if an interrupted rotation left only the pending key
    if pending_path.exists() {
        if let Ok(secret_b64) = fs::read_to_string(pending_path) {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                return Ok(decoded);
            }
        }
    }

    // Never silently generate a brand-new key while an encrypted database already exists;
    // doing so would mask a missing/unreadable key and trigger false corruption handling.
    if db_exists {
        return Err(
            "An encrypted database exists, but its encryption key is missing or unreadable. Restore from backup or erase local data to start over."
                .to_string(),
        );
    }

    // 4. Generate a new secret for a brand-new database
    let mut secret = vec![0u8; 32];
    {
        use rand::RngCore;
        rand::rngs::OsRng.fill_bytes(&mut secret);
    }
    let secret_b64 = base64::engine::general_purpose::STANDARD.encode(&secret);
    save_master_secret(&secret_b64, key_path)?;

    Ok(secret)
}

/// Reads all alternate stored master secrets (keychain, legacy `data.key`, and crash-safe
/// `data.key.pending`) that differ from `primary`.
fn alternate_master_secrets(primary: &[u8], key_path: &Path, pending_path: &Path) -> Vec<Vec<u8>> {
    use keyring::Entry;

    let mut candidates: Vec<Vec<u8>> = Vec::new();
    let mut push_unique = |decoded: Vec<u8>| {
        if decoded.as_slice() != primary && !candidates.iter().any(|c| c == &decoded) {
            candidates.push(decoded);
        }
    };

    if let Ok(entry) = Entry::new("org.pedigreepro.app", "db_master_secret") {
        if let Ok(secret_b64) = entry.get_password() {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                push_unique(decoded);
            }
        }
    }
    for path in [key_path, pending_path] {
        if let Ok(secret_b64) = fs::read_to_string(path) {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim())
            {
                push_unique(decoded);
            }
        }
    }

    candidates
}

fn get_or_create_device_id(db_path: &Path, _db_exists: bool) -> Result<String, String> {
    let mut hasher = Sha256::new();
    hasher.update(db_path.to_string_lossy().as_bytes());
    let hash = hasher.finalize();
    let id = hex::encode(&hash[..16]);
    Ok(format!("device-{}", &id[..12]))
}

pub fn read_device_id_from_db(conn: &Connection) -> Option<String> {
    conn.query_row("SELECT device_id FROM app_preferences LIMIT 1", [], |row| {
        row.get(0)
    })
    .ok()
}

pub fn rotate_encryption_key(app: &tauri::AppHandle, conn: &Connection) -> Result<(), String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let key_path = app_dir.join(KEY_FILE);
    let pending_path = app_dir.join(PENDING_KEY_FILE);

    let mut new_secret = vec![0u8; 32];
    {
        use rand::RngCore;
        rand::rngs::OsRng.fill_bytes(&mut new_secret);
    }

    // The KDF salt must be the same value `init_db` derives when it opens the
    // database. `app_preferences` can still hold a device_id from an older
    // schema (multiple rows, `LIMIT 1` may pick a stale one), which would rekey
    // the file with a different salt and make it unopenable on the next launch.
    // Deriving it from the database path is authoritative.
    let db_path = app_dir.join("data.db");
    let device_id = get_or_create_device_id(&db_path, true)?;
    let derived_key = derive_key_bytes(&new_secret, &device_id);
    let new_secret_b64 = base64::engine::general_purpose::STANDARD.encode(&new_secret);

    let service = "org.pedigreepro.app";
    let username = "db_master_secret";

    // Capture the secret currently in use so local backups can be re-keyed too.
    let previous_secret_b64 = keyring::Entry::new(service, username)
        .ok()
        .and_then(|entry| entry.get_password().ok())
        .or_else(|| fs::read_to_string(&key_path).ok());

    // Crash-safe journal: persist the new secret to `data.key.pending` FIRST.
    // - If the process stops before `rekey`, the old primary key still opens `data.db`
    //   and the stale pending file is cleaned up on next start.
    // - If the process stops after `rekey` but before saving the primary store, the next
    //   start recovers from `data.key.pending`, promotes it to primary, and cleans up.
    write_key_file_atomic(&pending_path, &new_secret_b64)?;

    if let Err(rekey_err) = ppro_database::rekey(conn, &derived_key) {
        discard_pending_key(&pending_path);
        return Err(format!("Failed to rekey database: {}", rekey_err));
    }

    // Local backups are copies of the database encrypted with the previous key.
    // Rekey them before promoting the primary store so database, backups, and pending
    // file stay aligned even if saving the primary store fails.
    if let Some(previous_b64) = previous_secret_b64.as_deref() {
        if let Ok(previous_secret) =
            base64::engine::general_purpose::STANDARD.decode(previous_b64.trim())
        {
            let previous_key = derive_key_bytes(&previous_secret, &device_id);
            rekey_local_backups(&app_dir, &previous_key, &derived_key);
        }
    }

    save_master_secret(&new_secret_b64, &key_path).map_err(|e| {
        format!(
            "The database was re-keyed, but the new key could not be saved. The next start will recover it automatically: {}",
            e
        )
    })?;
    discard_pending_key(&pending_path);

    Ok(())
}

/// Re-encrypts backup copies with `new_key`.
///
/// Backup files are full database copies, so they carry the encryption key of the
/// moment they were written. Anything that does not open with `old_key` predates
/// that key and is reported: it can no longer be restored and the user needs to
/// know before relying on it.
fn rekey_local_backups(
    app_dir: &std::path::Path,
    old_key: &[u8; KEY_LEN],
    new_key: &[u8; KEY_LEN],
) {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(entries) = fs::read_dir(app_dir.join("backups")) {
        candidates.extend(entries.flatten().map(|entry| entry.path()));
    }
    if let Ok(entries) = fs::read_dir(app_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with("data_backup_") || name.starts_with("data_pre_restore_") {
                candidates.push(entry.path());
            }
        }
    }

    for path in candidates {
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        if !name.ends_with(".db") {
            continue;
        }
        match ppro_database::open_encrypted(&path, old_key) {
            Ok(conn) => {
                if let Err(e) = ppro_database::rekey(&conn, new_key) {
                    eprintln!("WARNING: Failed to rekey backup {}: {}", name, e);
                }
            }
            Err(_) => eprintln!(
                "WARNING: Backup {} is encrypted with an older key and cannot be rekeyed",
                name
            ),
        }
    }
}

pub fn backup_database(app: &tauri::AppHandle) -> Result<String, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let db_path = app_dir.join("data.db");
    if !db_path.exists() {
        return Err("No database found to back up".to_string());
    }

    let backups_dir = app_dir.join("backups");
    fs::create_dir_all(&backups_dir)
        .map_err(|e| format!("Failed to create backups directory: {}", e))?;

    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let backup_name = format!("data_backup_{}.db", timestamp);
    let backup_path = backups_dir.join(&backup_name);

    fs::copy(&db_path, &backup_path).map_err(|e| format!("Failed to copy database: {}", e))?;

    // A backup that cannot be reopened is not a backup. Verify the copy with the
    // key that will be used to restore it, and discard it on failure rather than
    // leaving a plausible-looking but useless file behind.
    let key = derive_device_key(&app_dir)?;
    if let Err(e) = backup_opens_with(&backup_path, &key) {
        let _ = fs::remove_file(&backup_path);
        return Err(format!(
            "Backup verification failed and the copy was discarded: {}",
            e
        ));
    }

    // Rolling retention: keep the 10 most recent backups
    if let Ok(entries) = fs::read_dir(&backups_dir) {
        let mut backup_files: Vec<_> = entries
            .filter_map(|e| e.ok())
            .filter(|e| {
                let name = e.file_name().to_string_lossy().to_string();
                name.starts_with("data_backup_") && name.ends_with(".db")
            })
            .collect();
        backup_files.sort_by_key(|e| std::cmp::Reverse(e.file_name()));
        if backup_files.len() > 10 {
            for old_file in &backup_files[10..] {
                let _ = fs::remove_file(old_file.path());
            }
        }
    }

    Ok(backup_path.to_string_lossy().to_string())
}

fn validate_backup_file(app: &tauri::AppHandle, backup_path: &str) -> Result<(), String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    let key = derive_device_key(&app_dir)?;
    backup_opens_with(std::path::Path::new(backup_path), &key).map_err(|e| {
        format!(
            "Invalid backup file: {} (corrupted, or encrypted with a different key)",
            e
        )
    })
}

pub fn restore_database(app: &tauri::AppHandle, backup_path: &str) -> Result<(), String> {
    crate::commands::validate_import_path(app, backup_path)?;

    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let db_path = app_dir.join("data.db");

    if !std::path::Path::new(backup_path).exists() {
        return Err(format!("Backup file not found: {}", backup_path));
    }

    // Validate SQLCipher encrypted backup by attempting to decrypt/read sqlite_master
    validate_backup_file(app, backup_path)?;

    if db_path.exists() {
        let safety_backup = app_dir.join(format!(
            "data_pre_restore_{}.db",
            chrono::Utc::now().format("%Y%m%d_%H%M%S")
        ));
        let _ = fs::copy(&db_path, &safety_backup);

        // Prune older safety snapshots to keep at most the latest 2
        if let Ok(entries) = fs::read_dir(&app_dir) {
            let mut snapshots: Vec<PathBuf> = entries
                .filter_map(|e| e.ok().map(|d| d.path()))
                .filter(|p| {
                    p.file_name()
                        .and_then(|n| n.to_str())
                        .map(|s| s.starts_with("data_pre_restore_") && s.ends_with(".db"))
                        .unwrap_or(false)
                })
                .collect();
            snapshots.sort();
            while snapshots.len() > 2 {
                let oldest = snapshots.remove(0);
                let _ = fs::remove_file(oldest);
            }
        }
    }

    // Remove old WAL/SHM to avoid state mismatch
    let wal_path = db_path.with_extension("db-wal");
    if wal_path.exists() {
        let _ = fs::remove_file(&wal_path);
    }
    let shm_path = db_path.with_extension("db-shm");
    if shm_path.exists() {
        let _ = fs::remove_file(&shm_path);
    }

    fs::copy(backup_path, &db_path).map_err(|e| format!("Failed to restore database: {}", e))?;

    Ok(())
}

pub fn list_safety_snapshots(
    app: &tauri::AppHandle,
) -> Result<Vec<crate::commands::SafetySnapshot>, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let mut snapshots = Vec::new();
    if let Ok(entries) = fs::read_dir(&app_dir) {
        let mut files: Vec<PathBuf> = entries
            .filter_map(|e| e.ok().map(|d| d.path()))
            .filter(|p| {
                p.file_name()
                    .and_then(|n| n.to_str())
                    .map(|s| s.starts_with("data_pre_restore_") && s.ends_with(".db"))
                    .unwrap_or(false)
            })
            .collect();
        files.sort();
        files.reverse(); // Newest first

        for file in files {
            if file.file_name().and_then(|n| n.to_str()).is_some() {
                // Parse timestamp from name like "data_pre_restore_20260821_193000.db"
                let created_at = if let Ok(meta) = fs::metadata(&file) {
                    if let Ok(created) = meta.created().or_else(|_| meta.modified()) {
                        let dt: chrono::DateTime<chrono::Utc> = created.into();
                        dt.to_rfc3339()
                    } else {
                        chrono::Utc::now().to_rfc3339()
                    }
                } else {
                    chrono::Utc::now().to_rfc3339()
                };

                snapshots.push(crate::commands::SafetySnapshot {
                    id: file.to_string_lossy().to_string(),
                    created_at,
                });
            }
        }
    }

    Ok(snapshots)
}

pub fn wipe_all_database_data(app_dir: &PathBuf) -> Result<(), String> {
    use keyring::Entry;
    use std::path::Path;

    /// Deletes a file, treating "already gone" as success.
    fn remove_file(path: &Path) -> Result<(), String> {
        match fs::remove_file(path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(format!("{}: {}", path.display(), e)),
        }
    }

    /// Deletes a directory tree, treating "already gone" as success.
    fn remove_dir(path: &Path) -> Result<(), String> {
        match fs::remove_dir_all(path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(format!("{}: {}", path.display(), e)),
        }
    }

    // Errors are collected rather than discarded: the caller reports success to
    // the clinician, and a partially erased device must never look like a
    // completed erasure.
    let mut failures: Vec<String> = Vec::new();

    // 1. Delete data.db, data.db-wal, data.db-shm, and master/pending key files
    let db_path = app_dir.join("data.db");
    for path in [
        db_path.clone(),
        db_path.with_extension("db-wal"),
        db_path.with_extension("db-shm"),
        app_dir.join(KEY_FILE),
        app_dir.join(PENDING_KEY_FILE),
    ] {
        if let Err(e) = remove_file(&path) {
            failures.push(e);
        }
    }

    // 2. Delete all backups and quarantined databases
    for dir in [app_dir.join("backups"), app_dir.join("quarantine")] {
        if let Err(e) = remove_dir(&dir) {
            failures.push(e);
        }
    }

    if let Ok(entries) = fs::read_dir(app_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if let Some(file_name) = path.file_name().and_then(|n| n.to_str()) {
                if file_name.starts_with("data_backup_")
                    || file_name.starts_with("data_pre_restore_")
                {
                    if let Err(e) = remove_file(&path) {
                        failures.push(e);
                    }
                }
            }
        }
    } else {
        failures.push(format!("could not list {}", app_dir.display()));
    }

    // 3. Delete master secret from keychain
    match Entry::new("org.pedigreepro.app", "db_master_secret") {
        Ok(entry) => match entry.delete_password() {
            Ok(()) => {}
            Err(keyring::Error::NoEntry) => {}
            Err(e) => failures.push(format!("keychain master secret: {}", e)),
        },
        Err(e) => failures.push(format!("keychain access: {}", e)),
    }

    if failures.is_empty() {
        Ok(())
    } else {
        Err(format!(
            "Some local data could not be erased: {}",
            failures.join("; ")
        ))
    }
}

fn persist_device_id(conn: &Connection, device_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT INTO app_preferences (device_id, theme, updated_at)
         VALUES (?1, 'clinical', datetime('now'))
         ON CONFLICT(device_id) DO UPDATE
         SET device_id = ?1, updated_at = datetime('now')",
        rusqlite::params![device_id],
    )
    .map_err(|e| format!("Failed to persist device_id: {}", e))?;
    Ok(())
}

fn run_migrations(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _migrations (
            version     INTEGER PRIMARY KEY,
            name        TEXT NOT NULL,
            applied_at  TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .map_err(|e| format!("Failed to create _migrations table: {}", e))?;

    let migrations: Vec<(i32, &str, &str)> = vec![
        (
            1,
            "001_initial",
            include_str!("../../../../lib/db/migrations/001_initial.sql"),
        ),
        (
            2,
            "002_clinical_annotations",
            include_str!("../../../../lib/db/migrations/002_clinical_annotations.sql"),
        ),
        (
            3,
            "003_drop_deprecated_columns",
            include_str!("../../../../lib/db/migrations/003_drop_deprecated_columns.sql"),
        ),
        (
            4,
            "004_share_log",
            include_str!("../../../../lib/db/migrations/004_share_log.sql"),
        ),
        (
            5,
            "005_share_links",
            include_str!("../../../../lib/db/migrations/005_share_links.sql"),
        ),
        (
            6,
            "006_nodes_couple_counts",
            include_str!("../../../../lib/db/migrations/006_nodes_couple_counts.sql"),
        ),
        (
            7,
            "007_patients_clinician_key_index",
            include_str!("../../../../lib/db/migrations/007_patients_clinician_key_index.sql"),
        ),
        (
            8,
            "008_colleagues",
            include_str!("../../../../lib/db/migrations/008_colleagues.sql"),
        ),
    ];

    for (version, name, sql) in &migrations {
        let already_applied: bool = conn
            .query_row(
                "SELECT COUNT(*) > 0 FROM _migrations WHERE version = ?1",
                rusqlite::params![version],
                |row| row.get(0),
            )
            .unwrap_or(false);

        if already_applied {
            continue;
        }

        conn.execute_batch(sql)
            .map_err(|e| format!("Migration {} ({}) failed: {}", version, name, e))?;

        conn.execute(
            "INSERT INTO _migrations (version, name) VALUES (?1, ?2)",
            rusqlite::params![version, name],
        )
        .map_err(|e| format!("Failed to record migration {}: {}", version, e))?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_test_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "ppro-db-test-{}-{}-{}",
            tag,
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
        ));
        fs::create_dir_all(&dir).expect("create temp test dir");
        dir
    }

    #[test]
    fn write_key_file_atomic_replaces_content_without_leaving_temp_file() {
        let dir = temp_test_dir("atomic");
        let key_path = dir.join(KEY_FILE);
        write_key_file_atomic(&key_path, "first-secret").expect("first write");
        write_key_file_atomic(&key_path, "second-secret").expect("second write");
        assert_eq!(fs::read_to_string(&key_path).unwrap(), "second-secret");
        let leftover_tmp: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftover_tmp.is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn alternate_master_secrets_finds_pending_rotation_key_and_opens_rekeyed_db() {
        let dir = temp_test_dir("pending-recovery");
        let db_path = dir.join("data.db");
        let key_path = dir.join(KEY_FILE);
        let pending_path = dir.join(PENDING_KEY_FILE);

        let old_secret = [11u8; 32];
        let new_secret = [22u8; 32];
        let device_id = get_or_create_device_id(&db_path, false).unwrap();

        let new_key = derive_key_bytes(&new_secret, &device_id);
        let conn = ppro_database::open_encrypted(&db_path, &new_key).unwrap();
        conn.execute_batch(
            "CREATE TABLE marker (v TEXT); INSERT INTO marker VALUES ('recovered');",
        )
        .unwrap();
        drop(conn);

        write_key_file_atomic(
            &key_path,
            &base64::engine::general_purpose::STANDARD.encode(old_secret),
        )
        .unwrap();
        write_key_file_atomic(
            &pending_path,
            &base64::engine::general_purpose::STANDARD.encode(new_secret),
        )
        .unwrap();

        let alternates = alternate_master_secrets(&old_secret, &key_path, &pending_path);
        assert!(
            alternates.iter().any(|cand| cand.as_slice() == new_secret),
            "pending key must be included in recovery candidates"
        );

        let recovered_conn = alternates
            .iter()
            .find_map(|cand| {
                let k = derive_key_bytes(cand, &device_id);
                let c = ppro_database::open_encrypted(&db_path, &k).ok()?;
                c.execute_batch("SELECT count(*) FROM sqlite_master;")
                    .ok()?;
                Some(c)
            })
            .expect("pending secret should reopen rekeyed database");
        let val: String = recovered_conn
            .query_row("SELECT v FROM marker", [], |r| r.get(0))
            .unwrap();
        assert_eq!(val, "recovered");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn wipe_removes_pending_key_file_alongside_db_and_key() {
        let dir = temp_test_dir("wipe-pending");
        fs::write(dir.join("data.db"), b"stub").unwrap();
        write_key_file_atomic(&dir.join(KEY_FILE), "primary").unwrap();
        write_key_file_atomic(&dir.join(PENDING_KEY_FILE), "pending").unwrap();

        let _ = wipe_all_database_data(&dir);
        assert!(!dir.join("data.db").exists());
        assert!(!dir.join(KEY_FILE).exists());
        assert!(!dir.join(PENDING_KEY_FILE).exists());
        let _ = fs::remove_dir_all(&dir);
    }
}

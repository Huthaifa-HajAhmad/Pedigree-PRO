// Safety snapshots: copies of the database taken before a restore. The two newest are kept.
use crate::records::SafetySnapshot;
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

/// Copies the database file to a new pre-restore snapshot in `app_dir`, then keeps
/// only the two newest snapshots. Returns the path of the new copy.
///
/// Fails when the copy cannot be made, so the caller stops the restore. A restore
/// that overwrites the database without a copy has no way back.
pub(super) fn create_safety_snapshot(db_path: &std::path::Path, app_dir: &std::path::Path) -> Result<PathBuf, String> {
    let safety_backup = app_dir.join(format!(
        "data_pre_restore_{}.db",
        chrono::Utc::now().format("%Y%m%d_%H%M%S")
    ));
    fs::copy(db_path, &safety_backup).map_err(|e| {
        format!(
            "Could not save a safety copy of the current database, so the restore was not started: {}",
            e
        )
    })?;

    // Prune older safety snapshots to keep at most the latest 2
    if let Ok(entries) = fs::read_dir(app_dir) {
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
    Ok(safety_backup)
}

pub fn list_safety_snapshots(app: &tauri::AppHandle) -> Result<Vec<SafetySnapshot>, String> {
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
                // The snapshot time is the file's creation time (or its last change time).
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

                snapshots.push(SafetySnapshot {
                    id: file.to_string_lossy().to_string(),
                    created_at,
                });
            }
        }
    }

    Ok(snapshots)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::test_support::scratch_dir;

    #[test]
    fn safety_snapshot_is_a_copy_of_the_current_database() {
        let dir = scratch_dir();
        let db_path = dir.join("data.db");
        fs::write(&db_path, b"current data").unwrap();

        let snapshot = create_safety_snapshot(&db_path, &dir).expect("snapshot should be made");

        assert_eq!(fs::read(&snapshot).unwrap(), b"current data");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn safety_snapshot_failure_is_reported() {
        let dir = scratch_dir();

        let result = create_safety_snapshot(&dir.join("missing.db"), &dir);

        assert!(result.is_err(), "a missing source must not look like a made copy");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn safety_snapshots_keep_only_the_two_newest() {
        let dir = scratch_dir();
        let db_path = dir.join("data.db");
        fs::write(&db_path, b"current").unwrap();
        for stamp in ["20000101_000001", "20000101_000002", "20000101_000003"] {
            fs::write(dir.join(format!("data_pre_restore_{}.db", stamp)), b"old").unwrap();
        }

        create_safety_snapshot(&db_path, &dir).unwrap();

        let remaining = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().starts_with("data_pre_restore_"))
            .count();
        assert_eq!(remaining, 2);
        fs::remove_dir_all(&dir).unwrap();
    }
}

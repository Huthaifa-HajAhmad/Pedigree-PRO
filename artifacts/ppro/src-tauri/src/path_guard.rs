// Pedigree PRO — Import Path Guard
//
// Checks that a file path sent by the frontend is inside a folder the app may read from:
// its own data folder, the Documents, Downloads or Desktop folder.

use std::path::PathBuf;

/// Returns an error unless `path` points to a file inside an allowed folder.
pub(crate) fn validate_import_path(app: &tauri::AppHandle, path: &str) -> Result<(), String> {
    use tauri::Manager;
    let canonical = PathBuf::from(path).canonicalize()
        .map_err(|e| format!("Invalid path '{}': {}", path, e))?;
    let app_data = app.path().app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;

    let mut allowed_dirs = vec![app_data];
    if let Some(doc) = dirs::document_dir() {
        allowed_dirs.push(doc);
    }
    if let Some(dl) = dirs::download_dir() {
        allowed_dirs.push(dl);
    }
    if let Some(desk) = dirs::desktop_dir() {
        allowed_dirs.push(desk);
    }

    let is_allowed = allowed_dirs.iter().any(|dir| {
        if let Ok(dir_canonical) = dir.canonicalize() {
            canonical.starts_with(&dir_canonical)
        } else {
            false
        }
    });
    if !is_allowed {
        return Err(format!("Access denied: path '{}' is outside allowed directories", path));
    }
    Ok(())
}

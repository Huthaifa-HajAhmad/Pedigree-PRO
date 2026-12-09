// Import commands: bring a .ppro file or its JSON into the library, and check import paths.
use super::pedigrees::get_pedigree;
use super::types::PedigreeImport;
use crate::path_guard::validate_import_path;
use crate::AppState;
use tauri::State;

pub(super) fn import_result(
    state: State<AppState>,
    outcome: crate::import_native::ImportOutcome,
) -> Result<PedigreeImport, String> {
    let pedigree = get_pedigree(state, outcome.pedigree_id)?;
    Ok(PedigreeImport { pedigree, duplicate: outcome.duplicate })
}

/// Imports a pedigree from a native .ppro JSON file.
///
/// This is the standard import path for files produced by Pedigree PRO's
/// export feature, or received via encrypted sharing (colleague-to-colleague).
///
/// The .ppro content is read from the file at `path` and imported with full
/// cryptographic provenance verification.
#[tauri::command(rename_all = "snake_case")]
pub fn import_pedigree_native(
    app: tauri::AppHandle,
    state: State<AppState>,
    path: String,
    importer_key: String,
) -> Result<PedigreeImport, String> {
    validate_import_path(&app, &path)?;
    let ppro_json = std::fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read file '{}': {}", path, e))?;

    let outcome = crate::import_native::import_pedigree_ppro(
        state.db_mutex()?,
        &ppro_json,
        Some(importer_key.as_str()),
    )?;
    import_result(state, outcome)
}

/// Imports a pedigree from raw .ppro JSON content (not a file path).
/// Used by the frontend after client-side decryption of shared data.
#[tauri::command(rename_all = "snake_case")]
pub fn import_pedigree_from_json(
    state: State<AppState>,
    json_content: String,
    importer_key: String,
) -> Result<PedigreeImport, String> {
    if json_content.len() > 15 * 1024 * 1024 {
        return Err("Import content exceeds maximum permitted size of 15MB".to_string());
    }
    let outcome = crate::import_native::import_pedigree_ppro(
        state.db_mutex()?,
        &json_content,
        Some(importer_key.as_str()),
    )?;
    import_result(state, outcome)
}


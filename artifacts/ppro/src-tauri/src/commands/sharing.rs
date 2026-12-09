// Sharing commands: send a pedigree through the relay, revoke a share, and open or read shared links.
use super::imports::import_result;
use super::types::{PedigreeImport, ShareResult};
use crate::AppState;
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub async fn share_pedigree(
    state: State<'_, AppState>,
    pedigree_id: i64,
    _recipient_key: String,
) -> Result<String, String> {
    let ppro_json = crate::export::export_pedigree_ppro_inner(state.db_mutex()?, pedigree_id, &_recipient_key)?;
    Ok(ppro_json)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_share(
    ciphertext: String,
    encrypted_key: String,
    ttl_hours: Option<u32>,
) -> Result<ShareResult, String> {
    let (share_token, share_url, revoke_token, expires_at) =
        crate::relay::share_encrypted_payload(&ciphertext, &encrypted_key, ttl_hours).await?;
    Ok(ShareResult {
        share_token,
        share_url,
        revoke_token,
        expires_at: Some(expires_at),
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_revoke(
    share_token: String,
    revoke_token: Option<String>,
) -> Result<(), String> {
    crate::relay::revoke_shared_payload(&share_token, revoke_token.as_deref()).await
}

/// Opens a share link (relay or offline) and imports the pedigree it carries.
#[tauri::command(rename_all = "snake_case")]
pub async fn import_shared(
    state: State<'_, AppState>,
    share_token: String,
    importer_key: Option<String>,
    fallback_token: Option<String>,
) -> Result<PedigreeImport, String> {
    let outcome = crate::share_link::import_shared_link(
        state.db_mutex()?,
        &share_token,
        importer_key.as_deref(),
        fallback_token.as_deref(),
    )
    .await?;
    import_result(state, outcome)
}

/// Reads a share link (relay or offline) for the share page, without importing it.
#[tauri::command(rename_all = "snake_case")]
pub async fn decode_shared_pedigree(
    state: State<'_, AppState>,
    share_token: String,
    fallback_token: Option<String>,
) -> Result<crate::share_link::SharedPedigreeView, String> {
    crate::share_link::decode_shared_view(state.db_mutex()?, &share_token, fallback_token.as_deref()).await
}

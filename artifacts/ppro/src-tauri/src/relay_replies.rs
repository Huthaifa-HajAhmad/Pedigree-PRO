// Pedigree PRO — Replies to Colleague Invites
//
// A colleague who accepts an invite leaves one encrypted reply on the relay, and
// the sender of the invite collects it. The frontend encrypts and decrypts it.

use serde::{Deserialize, Serialize};

use crate::relay::{relay_base_url, RelayErrorResponse};

#[derive(Deserialize)]
struct StoredReply {
    ciphertext: Option<String>,
}

async fn post<T: Serialize>(path: &str, body: &T) -> Result<reqwest::Response, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|_| "Unable to initialize sharing network client".to_string())?;
    let response = client
        .post(format!("{}/api/relay/{}", relay_base_url(), path))
        .json(body)
        .send()
        .await
        .map_err(|_| {
            "Unable to connect to sharing relay service. Please check your network connection."
                .to_string()
        })?;

    let status = response.status();
    if status.is_success() {
        return Ok(response);
    }
    Err(response
        .json::<RelayErrorResponse>()
        .await
        .map(|e| e.error)
        .unwrap_or_else(|_| format!("HTTP {}", status)))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_reply(share_token: String, ciphertext: String) -> Result<(), String> {
    let body = serde_json::json!({ "share_token": share_token, "ciphertext": ciphertext });
    post("reply", &body).await.map(|_| ())
}

/// `None` means there is no reply yet.
#[tauri::command(rename_all = "snake_case")]
pub async fn relay_read_reply(
    share_token: String,
    revoke_token: String,
) -> Result<Option<String>, String> {
    let body = serde_json::json!({ "share_token": share_token, "revoke_token": revoke_token });
    post("reply/read", &body)
        .await?
        .json::<StoredReply>()
        .await
        .map(|reply| reply.ciphertext)
        .map_err(|_| "Invalid response received from sharing relay service".to_string())
}

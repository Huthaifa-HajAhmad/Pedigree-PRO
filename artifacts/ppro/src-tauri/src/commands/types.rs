// Data shapes that commands take in from the frontend and send back to it.
use crate::records::Pedigree;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Profile {
    pub id: String,
    pub display_name: String,
    pub role_label: String,
    pub public_key: String,
    pub created_at: String,
    pub last_used_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfileInput {
    pub display_name: String,
    pub role_label: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Patient {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub sex: Option<String>,
    pub ethnicity: Option<String>,
    pub referral_reason: Option<String>,
    pub clinician_key: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PatientInput {
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub sex: Option<String>,
    pub ethnicity: Option<String>,
    pub referral_reason: Option<String>,
    pub clinician_key: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PedigreeSummary {
    pub id: i64,
    pub title: String,
    pub patient_id: Option<i64>,
    pub node_count: i64,
    pub version_count: i64,
    pub creator_key: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PedigreeInput {
    pub title: String,
    pub patient_id: Option<i64>,
    pub canvas_data: Option<String>,
    pub notes: Option<String>,
    pub creator_key: String,
    /// Ed25519 signature over (canvas_hash || created_at), computed by the frontend
    /// using the creator's private key from the OS keychain.
    pub creator_signature: Option<String>,
}

/// Reads a field that a partial update may send as `null`.
/// With `#[serde(default)]`, a missing field gives `None` (keep the stored value)
/// and an explicit `null` gives `Some(None)` (clear the stored value).
fn present_or_null<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

/// Fields for a partial patient update. A field that is left out keeps its stored value.
#[derive(Debug, Deserialize)]
pub struct PatientUpdateInput {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub date_of_birth: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub sex: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub ethnicity: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub referral_reason: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub clinician_key: Option<Option<String>>,
}

/// Fields for a partial pedigree update. A tab rename sends only `title`.
/// A field that is left out keeps its stored value; an explicit `null` clears it.
#[derive(Debug, Deserialize)]
pub struct PedigreeUpdateInput {
    pub title: Option<String>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub patient_id: Option<Option<i64>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub canvas_data: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub notes: Option<Option<String>>,
    #[serde(default, deserialize_with = "present_or_null")]
    pub creator_signature: Option<Option<String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct VersionInput {
    pub label: Option<String>,
    pub canvas_data: String,
    pub thumbnail: Option<String>,
    pub saver_key: String,
    /// Ed25519 signature over (canvas_hash || created_at), computed by the frontend
    /// using the saver's private key from the OS keychain.
    pub saver_signature: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DashboardStats {
    pub total_patients: i64,
    pub total_pedigrees: i64,
    pub total_profiles: i64,
    pub pedigrees_this_week: i64,
    pub pedigrees_this_month: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ActivityItem {
    pub id: i64,
    pub action: String,
    pub subject: String,
    pub actor_key: Option<String>,
    pub timestamp: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Preferences {
    pub device_id: String,
    pub theme: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ShareResult {
    pub share_token: String,
    pub share_url: String,
    pub revoke_token: Option<String>,
    pub expires_at: Option<String>,
}

/// A pedigree returned by an import. `duplicate` is true when the file's canvas was
/// already in the library, so the existing pedigree is returned and nothing new is created.
#[derive(Debug, Serialize)]
pub struct PedigreeImport {
    #[serde(flatten)]
    pub pedigree: Pedigree,
    pub duplicate: bool,
}

// Pedigree PRO — .ppro Format Types
//
// The JSON shapes of a .ppro file (ADR-004 §4.3). The export and the native import
// both use these types, so the two sides cannot drift apart.

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct PproExport {
    pub format_version: String,
    pub export_type: String, // "pedigree" | "patient" | "profile"
    pub pedigree: Option<PproPedigreeData>,
    pub provenance: PproProvenance,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproPedigreeData {
    pub title: String,
    pub canvas_data: Option<serde_json::Value>,
    pub canvas_hash: Option<String>,
    pub notes: Option<String>,
    pub node_annotations: Vec<serde_json::Value>,
    pub phenotypes: Vec<serde_json::Value>,
    pub version_history: Vec<PproVersionEntry>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproVersionEntry {
    pub version_number: i64,
    pub label: Option<String>,
    pub canvas_data: String,
    pub canvas_hash: Option<String>,
    pub saver_key: Option<String>,
    pub saver_signature: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproProvenance {
    pub creator_key: String,
    pub creator_signature: Option<String>,
    pub exported_at: String,
    pub exported_by_key: String,
    pub export_signature: Option<String>,
}

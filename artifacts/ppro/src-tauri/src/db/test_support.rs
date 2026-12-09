// Scratch folders for database tests. Each test makes its own folder and removes it when done.
use std::fs;
use std::path::PathBuf;

/// A fresh folder under the system temp directory. The test removes it.
pub(crate) fn scratch_dir() -> PathBuf {
    let dir = std::env::temp_dir().join(format!("ppro-db-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&dir).expect("create scratch dir");
    dir
}

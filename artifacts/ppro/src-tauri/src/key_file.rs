// Pedigree PRO — The master key file.
//
// The key file holds the database's master secret when the OS keychain cannot.
// On Windows the secret is protected with DPAPI (Windows' own per-account encryption),
// so another Windows account on the same PC, or a copy of the disk, cannot read it.
// On macOS and Linux the file stays plain text, readable only by its owner (0600).
// This build has no per-account protection for those systems, so Settings warns the user.

use std::fs;
use std::path::Path;

#[cfg(windows)]
use base64::{engine::general_purpose::STANDARD, Engine};

/// Marks a key file whose secret is protected with DPAPI. A file without this marker is
/// the older plain-text format, and it is protected the next time it is read.
#[cfg(windows)]
const PROTECTED_HEADER: &str = "PPRO-DPAPI-V1:";

/// Writes the base64 master secret to the key file, protected for the current Windows account.
#[cfg(windows)]
pub fn write_key_file(path: &Path, secret_b64: &str) -> Result<(), String> {
    let blob = dpapi::protect(secret_b64.as_bytes())?;
    let text = format!("{PROTECTED_HEADER}{}", STANDARD.encode(blob));
    fs::write(path, text).map_err(|e| format!("Failed to write key file: {}", e))
}

/// Reads the base64 master secret from the key file.
///
/// Returns `Ok(None)` when there is no key file. Returns an error when the file exists but
/// cannot be opened, for example because another Windows account wrote it. Callers must
/// not replace such a file with a new key, because that would lose the only way to open
/// the database. An older plain-text file is protected in place when it is read.
#[cfg(windows)]
pub fn read_key_file(path: &Path) -> Result<Option<String>, String> {
    let Some(text) = read_text(path)? else {
        return Ok(None);
    };
    let Some(encoded) = text.strip_prefix(PROTECTED_HEADER) else {
        // Older builds wrote the secret as plain text. Protect it now, so the plain copy
        // does not stay on disk. The secret is still returned if this fails.
        if let Err(err) = write_key_file(path, text.trim()) {
            eprintln!("WARNING: Could not protect the key file: {}", err);
        }
        return Ok(Some(text));
    };
    let blob = STANDARD
        .decode(encoded.trim())
        .map_err(|e| format!("The key file is damaged: {}", e))?;
    let secret = dpapi::unprotect(&blob)?;
    String::from_utf8(secret)
        .map(Some)
        .map_err(|e| format!("The key file is damaged: {}", e))
}

/// Writes the base64 master secret to the key file with owner-only permissions.
#[cfg(not(windows))]
pub fn write_key_file(path: &Path, secret_b64: &str) -> Result<(), String> {
    use std::io::Write;

    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options
        .open(path)
        .map_err(|e| format!("Failed to write key file: {}", e))?;
    file.write_all(secret_b64.as_bytes())
        .map_err(|e| format!("Failed to write key file: {}", e))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(path, fs::Permissions::from_mode(0o600))
            .map_err(|e| format!("Failed to restrict key file permissions: {}", e))?;
    }
    Ok(())
}

/// Reads the base64 master secret from the key file. Returns `Ok(None)` when there is no
/// key file. On macOS and Linux the file is plain text, so there is nothing to unprotect.
#[cfg(not(windows))]
pub fn read_key_file(path: &Path) -> Result<Option<String>, String> {
    read_text(path)
}

/// Reads the key file as text. Returns `Ok(None)` when the file does not exist.
fn read_text(path: &Path) -> Result<Option<String>, String> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(Some(text)),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(format!("Failed to read key file: {}", err)),
    }
}

/// Windows' per-account data protection (DPAPI). Data protected here can only be read back
/// by the same Windows account on the same PC.
#[cfg(windows)]
mod dpapi {
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};
    use windows_sys::Win32::Foundation::{GetLastError, LocalFree};
    use windows_sys::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    /// Encrypts `data` for the current Windows account. Never shows a prompt.
    pub fn protect(data: &[u8]) -> Result<Vec<u8>, String> {
        let input = input_blob(data);
        let mut output = empty_blob();
        // SAFETY: `input` points at `data`, which lives for the whole call. Windows fills
        // `output` with memory it allocates, and `take_output` copies it out and frees it.
        let ok = unsafe {
            CryptProtectData(
                &input,
                null(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        take_output(ok, output, "protect")
    }

    /// Decrypts data that `protect` made for the current Windows account.
    pub fn unprotect(data: &[u8]) -> Result<Vec<u8>, String> {
        let input = input_blob(data);
        let mut output = empty_blob();
        // SAFETY: same reasoning as in `protect`.
        let ok = unsafe {
            CryptUnprotectData(
                &input,
                null_mut(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        take_output(ok, output, "unprotect")
    }

    fn input_blob(data: &[u8]) -> CRYPT_INTEGER_BLOB {
        CRYPT_INTEGER_BLOB {
            cbData: data.len() as u32,
            pbData: data.as_ptr() as *mut u8,
        }
    }

    fn empty_blob() -> CRYPT_INTEGER_BLOB {
        CRYPT_INTEGER_BLOB {
            cbData: 0,
            pbData: null_mut(),
        }
    }

    /// Copies a result out of Windows' memory and frees it. `ok` is the BOOL that the call returned.
    fn take_output(ok: i32, output: CRYPT_INTEGER_BLOB, action: &str) -> Result<Vec<u8>, String> {
        if ok == 0 {
            // SAFETY: GetLastError only reads the error code of the calling thread.
            let code = unsafe { GetLastError() };
            return Err(format!("Windows could not {} the key file (error {})", action, code));
        }
        // SAFETY: after a successful call, `pbData` holds `cbData` bytes that stay valid until LocalFree.
        let bytes = unsafe { std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec() };
        // SAFETY: Windows allocated `pbData` with LocalAlloc, so LocalFree is the matching release.
        unsafe { LocalFree(output.pbData.cast::<c_void>()) };
        Ok(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A key file path inside a new scratch folder. The caller removes the folder.
    fn scratch_key_file() -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("ppro-key-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        dir.join("data.key")
    }

    #[test]
    fn a_written_key_file_reads_back_the_same_secret() {
        let path = scratch_key_file();

        write_key_file(&path, "c2VjcmV0").unwrap();

        assert_eq!(read_key_file(&path).unwrap().as_deref().map(str::trim), Some("c2VjcmV0"));
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_missing_key_file_is_not_an_error() {
        let path = scratch_key_file();

        assert_eq!(read_key_file(&path).unwrap(), None);
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn the_windows_key_file_does_not_hold_the_secret_in_plain_text() {
        let path = scratch_key_file();

        write_key_file(&path, "c2VjcmV0").unwrap();

        let on_disk = fs::read_to_string(&path).unwrap();
        assert!(on_disk.starts_with(PROTECTED_HEADER));
        assert!(!on_disk.contains("c2VjcmV0"));
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn an_older_plain_text_key_file_is_migrated_to_the_protected_format_on_read() {
        let path = scratch_key_file();
        fs::write(&path, "c2VjcmV0").unwrap();

        assert_eq!(read_key_file(&path).unwrap().as_deref().map(str::trim), Some("c2VjcmV0"));

        let on_disk = fs::read_to_string(&path).unwrap();
        assert!(on_disk.starts_with(PROTECTED_HEADER));
        assert!(!on_disk.contains("c2VjcmV0"));
        assert_eq!(read_key_file(&path).unwrap().as_deref().map(str::trim), Some("c2VjcmV0"));
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn a_key_file_that_cannot_be_unprotected_is_an_error_not_a_missing_key() {
        let path = scratch_key_file();
        fs::write(&path, format!("{PROTECTED_HEADER}AAAA")).unwrap();

        assert!(read_key_file(&path).is_err());
        assert!(path.exists(), "the unreadable key file must be left in place");
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn key_file_is_readable_by_its_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let path = scratch_key_file();
        fs::write(&path, "stale").unwrap();
        fs::set_permissions(&path, fs::Permissions::from_mode(0o644)).unwrap();

        write_key_file(&path, "c2VjcmV0").unwrap();

        let mode = fs::metadata(&path).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }
}

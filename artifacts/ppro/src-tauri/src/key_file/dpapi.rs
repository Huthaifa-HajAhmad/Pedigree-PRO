// Windows' per-account data protection (DPAPI). Data protected here can only be read back
// by the same Windows account on the same PC.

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

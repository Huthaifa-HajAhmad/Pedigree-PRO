// Tests for share links whose payload is fetched from the relay, and for replies that
// the relay or a link cannot read.

use super::*;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};

/// The relay tests set RELAY_URL, which is one process-wide variable. This lock makes
/// them run one at a time.
static RELAY_ENV: Mutex<()> = Mutex::new(());

/// Serves one HTTP response with `status` and `body` on a local port, and returns the base URL.
fn serve_once(status: &'static str, body: String) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}", listener.local_addr().unwrap());
    std::thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        read_request(&mut stream);
        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        stream.write_all(response.as_bytes()).unwrap();
    });
    url
}

/// Reads one whole HTTP request (headers and body), so the client gets a clean reply.
fn read_request(stream: &mut TcpStream) {
    let mut buf = Vec::new();
    let mut chunk = [0u8; 1024];
    loop {
        let read = stream.read(&mut chunk).unwrap();
        if read == 0 {
            return;
        }
        buf.extend_from_slice(&chunk[..read]);
        if let Some(head_end) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            let head = String::from_utf8_lossy(&buf[..head_end]).to_lowercase();
            let body_len = head
                .lines()
                .find_map(|line| line.strip_prefix("content-length:"))
                .and_then(|value| value.trim().parse::<usize>().ok())
                .unwrap_or(0);
            if buf.len() >= head_end + 4 + body_len {
                return;
            }
        }
    }
}

#[test]
fn a_relay_link_is_fetched_from_the_relay_and_opened_with_the_recipient_key() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    let link = fixture().sealed;
    let token = fragment_param(Some(&link.fragment), "token").unwrap();
    let relay_body = format!(r#"{{"ciphertext":"{token}","encrypted_key":""}}"#);
    std::env::set_var("RELAY_URL", serve_once("200 OK", relay_body));
    let db = db_with_profile_key("fixture-recipient", &link.private_key);

    let outcome = block_on(import_shared_link(&db, "RelayTok1234567890", None, None)).unwrap();

    assert_eq!(title_of(&db, outcome.pedigree_id), link.title);
}

#[test]
fn a_relay_link_the_relay_no_longer_holds_shows_the_expired_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("404 Not Found", "{}".to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert!(!view.encrypted);
    assert_eq!(view.decrypt_error.as_deref(), Some(SHARE_EXPIRED_VIEW_MESSAGE));
}

#[test]
fn importing_a_relay_link_the_relay_no_longer_holds_reports_the_relay_reason() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("404 Not Found", "{}".to_string()));
    let db = migrated_db();

    let err = block_on(import_shared_link(&db, "RelayTok1234567890", None, None)).unwrap_err();

    assert_eq!(err, crate::relay::SHARE_EXPIRED_REASON);
}

#[test]
fn a_relay_link_that_was_already_opened_shows_the_already_opened_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("410 Gone", "{}".to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert!(!view.encrypted);
    assert_eq!(view.decrypt_error.as_deref(), Some(SHARE_CONSUMED_VIEW_MESSAGE));
}

#[test]
fn a_relay_server_error_shows_the_unreachable_message_not_the_wrong_key_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("503 Service Unavailable", "{}".to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert_eq!(view.decrypt_error.as_deref(), Some(crate::relay::RELAY_UNREACHABLE_REASON));
}

#[test]
fn a_busy_relay_shows_the_unreachable_message_not_the_damaged_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("429 Too Many Requests", "{}".to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert_eq!(view.decrypt_error.as_deref(), Some(crate::relay::RELAY_UNREACHABLE_REASON));
}

#[test]
fn a_relay_that_cannot_be_connected_to_refuses_with_the_unreachable_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    // Bind a port and drop the listener straight away, so nothing listens there.
    let closed = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap();
    std::env::set_var("RELAY_URL", format!("http://{closed}"));
    let db = migrated_db();

    let err = block_on(import_shared_link(&db, "RelayTok1234567890", None, None)).unwrap_err();

    assert_eq!(err, crate::relay::RELAY_UNREACHABLE_REASON);
}

#[test]
fn only_tokens_of_9_to_40_letters_and_digits_count_as_relay_tokens() {
    assert!(looks_like_relay_token("abcdefghi"));
    assert!(!looks_like_relay_token("abcdefgh"));
    assert!(!looks_like_relay_token("abc-defghi"));
}

const DAMAGED_MESSAGE: &str = "This share link is damaged or incomplete. Ask the sender for a new link.";

#[test]
fn an_offline_link_whose_json_is_cut_short_shows_the_damaged_message() {
    let db = migrated_db();
    let token = URL_SAFE_NO_PAD.encode(br#"{"v":"#);

    let view = block_on(decode_shared_view(&db, &token, None)).unwrap();

    assert!(!view.encrypted);
    assert_eq!(view.decrypt_error.as_deref(), Some(DAMAGED_MESSAGE));
}

#[test]
fn an_offline_link_with_a_broken_base64_field_is_refused_as_damaged_not_wrong_key() {
    let db = migrated_db();
    let token = URL_SAFE_NO_PAD.encode(br#"{"v":"symmetric-gcm","nonce":"***","ciphertext":"AAAA"}"#);

    let err = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&format!("token={token}")))).unwrap_err();

    assert_eq!(err, DAMAGED_MESSAGE);
}

#[test]
fn a_relay_reply_that_is_not_json_shows_the_damaged_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("200 OK", "<html>proxy error</html>".to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert!(!view.encrypted);
    assert_eq!(view.decrypt_error.as_deref(), Some(DAMAGED_MESSAGE));
}

#[test]
fn a_relay_reply_without_its_ciphertext_shows_the_damaged_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("200 OK", r#"{"encrypted_key":""}"#.to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert_eq!(view.decrypt_error.as_deref(), Some(DAMAGED_MESSAGE));
}

#[test]
fn a_relay_ciphertext_that_is_not_base64_shows_the_damaged_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("200 OK", r#"{"ciphertext":"not*base64*","encrypted_key":""}"#.to_string()));
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "RelayTok1234567890", None)).unwrap();

    assert_eq!(view.decrypt_error.as_deref(), Some(DAMAGED_MESSAGE));
}

#[test]
fn importing_a_relay_reply_that_is_not_json_reports_the_damaged_message() {
    let _relay_env = RELAY_ENV.lock().unwrap_or_else(|e| e.into_inner());
    std::env::set_var("RELAY_URL", serve_once("200 OK", "not json".to_string()));
    let db = migrated_db();

    let err = block_on(import_shared_link(&db, "RelayTok1234567890", None, None)).unwrap_err();

    assert_eq!(err, DAMAGED_MESSAGE);
}

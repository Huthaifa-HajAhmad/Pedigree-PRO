// Shared helpers for the share link tests: the browser fixture, a migrated in-memory
// library, and a small runtime for the async link functions. The tests themselves are in
// the `offline` module (links that carry their payload) and the `relay` module (links
// fetched from the relay).

mod offline;
mod relay;

use super::*;
use crate::db::migrations::run_migrations;
use crate::profile_key_store::store_fallback_key;
use serde::Deserialize;

/// Links made by the browser build (see artifacts/ppro/src/test/offline-share-fixture.test.ts).
const FIXTURE: &str = include_str!("../../../src/test/fixtures/offline-share-links.json");

#[derive(Deserialize)]
struct Fixture {
    symmetric: Link,
    sealed: SealedLink,
}

#[derive(Deserialize)]
struct Link {
    fragment: String,
    title: String,
}

#[derive(Deserialize)]
struct SealedLink {
    fragment: String,
    private_key: String,
    title: String,
}

fn fixture() -> Fixture {
    serde_json::from_str(FIXTURE).expect("fixture is valid JSON")
}

fn migrated_db() -> Mutex<Connection> {
    let conn = Connection::open_in_memory().unwrap();
    conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
    run_migrations(&conn).unwrap();
    Mutex::new(conn)
}

/// A library with one profile whose private key is stored in the fallback table.
fn db_with_profile_key(profile_id: &str, private_key: &str) -> Mutex<Connection> {
    let db = migrated_db();
    {
        let conn = db.lock().unwrap();
        conn.execute(
            "INSERT INTO local_profiles (id, display_name, public_key) VALUES (?1, 'Tester', ?2)",
            params![profile_id, format!("pub-{}", profile_id)],
        )
        .unwrap();
        store_fallback_key(&conn, profile_id, private_key).unwrap();
    }
    db
}

fn block_on<T>(future: impl std::future::Future<Output = T>) -> T {
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
        .block_on(future)
}

fn title_of(db: &Mutex<Connection>, pedigree_id: i64) -> String {
    db.lock()
        .unwrap()
        .query_row("SELECT title FROM pedigrees WHERE id = ?1", params![pedigree_id], |row| row.get(0))
        .unwrap()
}

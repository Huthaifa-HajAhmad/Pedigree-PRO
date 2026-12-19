// Pedigree PRO — Saved Colleagues
//
// The people a clinician shares with, so that a sharing key is exchanged once and
// then chosen by name. The invite protocol itself runs in the frontend.

use rusqlite::{params, Connection, Row};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::AppState;

#[derive(Debug, Serialize)]
pub struct Colleague {
    id: i64,
    display_name: String,
    public_key: Option<String>,
    own_key: String,
    verified: bool,
    invite: Option<String>,
    created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct SaveColleagueInput {
    id: Option<i64>,
    display_name: String,
    public_key: Option<String>,
    own_key: String,
    verified: bool,
    invite: Option<String>,
}

const COLUMNS: &str = "id, display_name, public_key, own_key, verified, invite, created_at";

fn read_colleague(row: &Row) -> rusqlite::Result<Colleague> {
    Ok(Colleague {
        id: row.get(0)?,
        display_name: row.get(1)?,
        public_key: row.get(2)?,
        own_key: row.get(3)?,
        verified: row.get(4)?,
        invite: row.get(5)?,
        created_at: row.get(6)?,
    })
}

fn all_colleagues(conn: &Connection) -> rusqlite::Result<Vec<Colleague>> {
    conn.prepare(&format!(
        "SELECT {COLUMNS} FROM colleagues ORDER BY display_name COLLATE NOCASE, id"
    ))?
    .query_map([], read_colleague)?
    .collect()
}

fn write_colleague(conn: &Connection, input: &SaveColleagueInput) -> rusqlite::Result<Colleague> {
    let fields = params![
        input.display_name,
        input.public_key,
        input.own_key,
        input.verified,
        input.invite,
        input.id,
    ];
    let sql = match input.id {
        // `?6` is empty for a new colleague, so SQLite picks the next id.
        None => {
            "INSERT INTO colleagues (display_name, public_key, own_key, verified, invite, id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
        }
        Some(_) => {
            "UPDATE colleagues SET display_name = ?1, public_key = ?2, own_key = ?3,
             verified = ?4, invite = ?5 WHERE id = ?6"
        }
    };
    conn.execute(sql, fields)?;
    let id = input.id.unwrap_or_else(|| conn.last_insert_rowid());
    conn.query_row(
        &format!("SELECT {COLUMNS} FROM colleagues WHERE id = ?1"),
        params![id],
        read_colleague,
    )
}

#[tauri::command(rename_all = "snake_case")]
pub fn list_colleagues(state: State<AppState>) -> Result<Vec<Colleague>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    all_colleagues(&conn).map_err(|e| format!("Failed to list colleagues: {}", e))
}

/// Adds a colleague, or replaces every field of the one with this `id`.
#[tauri::command(rename_all = "snake_case")]
pub fn save_colleague(
    state: State<AppState>,
    input: SaveColleagueInput,
) -> Result<Colleague, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    write_colleague(&conn, &input).map_err(|e| format!("Failed to save colleague: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_colleague(state: State<AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM colleagues WHERE id = ?1", params![id])
        .map(|_| ())
        .map_err(|e| format!("Failed to delete colleague: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::import_native::tests::setup_in_memory_db;

    fn input(id: Option<i64>, name: &str, key: Option<&str>) -> SaveColleagueInput {
        SaveColleagueInput {
            id,
            display_name: name.to_string(),
            public_key: key.map(String::from),
            own_key: "mine".to_string(),
            verified: false,
            invite: key.is_none().then(|| "{}".to_string()),
        }
    }

    #[test]
    fn an_open_invite_becomes_a_colleague_and_keeps_its_id() {
        let db = setup_in_memory_db();
        let conn = db.lock().unwrap();
        let waiting = write_colleague(&conn, &input(None, "bo", None)).unwrap();
        write_colleague(&conn, &input(None, "Cy", None)).unwrap();
        write_colleague(&conn, &input(Some(waiting.id), "Bo", Some("their-key"))).unwrap();

        let saved = all_colleagues(&conn).unwrap();
        assert_eq!(saved.len(), 2);
        assert_eq!(saved[0].id, waiting.id);
        assert_eq!(saved[0].public_key.as_deref(), Some("their-key"));
        assert!(saved[0].invite.is_none());
    }

    #[test]
    fn one_key_belongs_to_one_colleague() {
        let db = setup_in_memory_db();
        let conn = db.lock().unwrap();
        write_colleague(&conn, &input(None, "Bo", Some("key"))).unwrap();
        assert!(write_colleague(&conn, &input(None, "Not Bo", Some("key"))).is_err());
        assert!(write_colleague(&conn, &input(Some(99), "Nobody", None)).is_err());
    }
}

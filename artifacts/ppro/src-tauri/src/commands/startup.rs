// Startup recovery commands: report why the database did not open, and retry or start over.
use crate::db::init::StartupError;
use crate::AppState;
use rusqlite::Connection;
use tauri::{AppHandle, State};

/// The reason the database did not open, or None when it is open.
#[tauri::command(rename_all = "snake_case")]
pub fn get_startup_error(state: State<AppState>) -> Option<StartupError> {
    state.startup_error()
}

/// Opens the existing database again. Fails again while it is still unreadable.
#[tauri::command(rename_all = "snake_case")]
pub fn retry_database_open(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    reopen(&state, crate::db::init::init_db(&app, false))
}

/// Starts with an empty database. The old database file is moved aside, not deleted.
#[tauri::command(rename_all = "snake_case")]
pub fn start_over_database(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    reopen(&state, crate::db::init::start_over(&app))
}

/// Puts a database that opened into the session, or records why it did not open.
fn reopen(state: &AppState, opened: Result<Connection, StartupError>) -> Result<(), String> {
    match opened {
        Ok(conn) => {
            *state.db.lock().map_err(|e| e.to_string())? = conn;
            state.mark_available();
            Ok(())
        }
        Err(error) => {
            let message = error.message.clone();
            state.mark_unavailable(error);
            Err(message)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::DB_UNAVAILABLE_MESSAGE;

    fn failed_state() -> AppState {
        AppState::from_startup(Err(StartupError::open_failed("Failed to open database.".to_string()))).unwrap()
    }

    #[test]
    fn a_successful_retry_puts_the_database_in_the_session() {
        let state = failed_state();

        let result = reopen(&state, Ok(Connection::open_in_memory().unwrap()));

        assert_eq!(result, Ok(()));
        assert!(state.lock_db().is_ok());
        assert!(state.startup_error().is_none());
    }

    #[test]
    fn a_failed_retry_keeps_the_error_and_says_why() {
        let state = failed_state();

        let result = reopen(&state, Err(StartupError::open_failed("Still unreadable.".to_string())));

        assert_eq!(result, Err("Still unreadable.".to_string()));
        assert_eq!(state.lock_db().err().as_deref(), Some(DB_UNAVAILABLE_MESSAGE));
        assert_eq!(state.startup_error().map(|e| e.message), Some("Still unreadable.".to_string()));
    }

    #[test]
    fn the_startup_error_serializes_with_its_kind_and_quarantine_folder() {
        let error = StartupError {
            kind: "quarantined",
            message: "Existing files have been safely quarantined to C:/x.".to_string(),
            quarantine_dir: Some("C:/x".to_string()),
        };

        let json = serde_json::to_value(&error).unwrap();

        assert_eq!(json["kind"], "quarantined");
        assert_eq!(json["quarantine_dir"], "C:/x");
    }
}

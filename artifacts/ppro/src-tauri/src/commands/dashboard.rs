// Dashboard commands: counts for the home screen and the recent activity log.
use super::types::{ActivityItem, DashboardStats};
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub fn get_dashboard_stats(state: State<AppState>) -> Result<DashboardStats, String> {
    let db = state.lock_db()?;

    let total_patients: i64 = db
        .query_row("SELECT COUNT(*) FROM patients", [], |row| row.get(0))
        .unwrap_or(0);

    let total_pedigrees: i64 = db
        .query_row("SELECT COUNT(*) FROM pedigrees", [], |row| row.get(0))
        .unwrap_or(0);

    let total_profiles: i64 = db
        .query_row("SELECT COUNT(*) FROM local_profiles", [], |row| row.get(0))
        .unwrap_or(0);

    let pedigrees_this_week: i64 = db
        .query_row(
            "SELECT COUNT(*) FROM pedigrees WHERE created_at >= datetime('now', '-7 days')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let pedigrees_this_month: i64 = db
        .query_row(
            "SELECT COUNT(*) FROM pedigrees WHERE created_at >= datetime('now', '-30 days')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    Ok(DashboardStats {
        total_patients,
        total_pedigrees,
        total_profiles,
        pedigrees_this_week,
        pedigrees_this_month,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_recent_activity(
    state: State<AppState>,
    limit: Option<i64>,
) -> Result<Vec<ActivityItem>, String> {
    let db = state.lock_db()?;
    let limit = limit.unwrap_or(20).clamp(1, 100);

    let mut stmt = db
        .prepare(
            "SELECT id, action, subject, actor_key, timestamp
             FROM activity_log ORDER BY timestamp DESC LIMIT ?1",
        )
        .map_err(|e| format!("Query error: {}", e))?;

    let activities = stmt
        .query_map(params![limit], |row| {
            Ok(ActivityItem {
                id: row.get(0)?,
                action: row.get(1)?,
                subject: row.get(2)?,
                actor_key: row.get(3)?,
                timestamp: row.get(4)?,
            })
        })
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(activities)
}

#[tauri::command(rename_all = "snake_case")]
pub fn clear_activity_log(state: State<AppState>) -> Result<(), String> {
    let db = state.lock_db()?;
    db.execute("DELETE FROM activity_log", [])
        .map_err(|e| format!("Delete error: {}", e))?;
    Ok(())
}

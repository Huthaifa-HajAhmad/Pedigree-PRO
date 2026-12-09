// Pedigree library list: one row per pedigree, with its node and version counts.
use super::types::PedigreeSummary;
use crate::AppState;
use rusqlite::{params, Connection};
use tauri::State;

/// Internal row from SQL query (includes canvas_data for post-processing).
struct SummaryRow {
    id: i64,
    title: String,
    patient_id: Option<i64>,
    node_count: i64,
    version_count: i64,
    creator_key: Option<String>,
    created_at: String,
    updated_at: String,
}

/// The list query. It always takes two values: ?1 is the patient id and ?2 the title
/// pattern. A filter whose value is NULL matches every row.
const SUMMARY_SQL: &str = "SELECT p.id, p.title, p.patient_id,
                CAST(COALESCE((
                    SELECT pv.nodes_count FROM pedigree_versions pv
                    WHERE pv.pedigree_id = p.id
                    ORDER BY pv.version_number DESC LIMIT 1
                ), CASE WHEN p.canvas_data IS NULL THEN 0 ELSE COALESCE(json_array_length(json_extract(p.canvas_data, '$.nodes')), 0) END) AS INTEGER) AS node_count,
                CAST(COUNT(DISTINCT pv.id) AS INTEGER) AS version_count,
                p.creator_key, p.created_at, p.updated_at
         FROM pedigrees p
         LEFT JOIN pedigree_versions pv ON pv.pedigree_id = p.id
         WHERE (?1 IS NULL OR p.patient_id = ?1)
           AND (?2 IS NULL OR p.title LIKE ?2)
         GROUP BY p.id ORDER BY p.updated_at DESC";

#[tauri::command(rename_all = "snake_case")]
pub fn list_pedigrees(
    state: State<AppState>,
    patient_id: Option<i64>,
    search: Option<String>,
) -> Result<Vec<PedigreeSummary>, String> {
    let db = state.lock_db()?;
    query_summaries(&db, patient_id, search)
}

/// Runs the list query. Split out from the command so it can be tested without a running app.
fn query_summaries(
    db: &Connection,
    patient_id: Option<i64>,
    search: Option<String>,
) -> Result<Vec<PedigreeSummary>, String> {
    let mut stmt = db.prepare(SUMMARY_SQL).map_err(|e| format!("Query error: {}", e))?;
    let pattern = search.map(|s| format!("%{}%", s));
    let rows: Vec<SummaryRow> = stmt
        .query_map(params![patient_id, pattern], map_summary_row)
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    let summaries: Vec<PedigreeSummary> = rows
        .into_iter()
        .map(|r| PedigreeSummary {
            id: r.id,
            title: r.title,
            patient_id: r.patient_id,
            node_count: r.node_count,
            version_count: r.version_count,
            creator_key: r.creator_key,
            created_at: r.created_at,
            updated_at: r.updated_at,
        })
        .collect();

    Ok(summaries)
}

fn map_summary_row(row: &rusqlite::Row) -> rusqlite::Result<SummaryRow> {
    Ok(SummaryRow {
        id: row.get(0)?,
        title: row.get(1)?,
        patient_id: row.get(2)?,
        node_count: row.get(3)?,
        version_count: row.get(4)?,
        creator_key: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;

    /// Two pedigrees: one linked to patient 1, one with no patient.
    fn library() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        conn.execute_batch(
            "INSERT INTO patients (id, first_name, last_name) VALUES (1, 'Ana', 'Ruiz');
             INSERT INTO pedigrees (title, patient_id, canvas_data, canvas_hash) VALUES ('Ruiz family', 1, NULL, 'a');
             INSERT INTO pedigrees (title, patient_id, canvas_data, canvas_hash) VALUES ('Other family', NULL, NULL, 'b');",
        )
        .unwrap();
        conn
    }

    fn titles(list: Vec<PedigreeSummary>) -> Vec<String> {
        list.into_iter().map(|p| p.title).collect()
    }

    #[test]
    fn lists_every_pedigree_without_filters() {
        assert_eq!(query_summaries(&library(), None, None).unwrap().len(), 2);
    }

    #[test]
    fn filters_by_patient_alone() {
        assert_eq!(titles(query_summaries(&library(), Some(1), None).unwrap()), ["Ruiz family"]);
    }

    #[test]
    fn filters_by_search_alone() {
        assert_eq!(titles(query_summaries(&library(), None, Some("Other".into())).unwrap()), ["Other family"]);
    }

    #[test]
    fn filters_by_patient_and_search_together() {
        assert!(query_summaries(&library(), Some(1), Some("Other".into())).unwrap().is_empty());
        assert_eq!(titles(query_summaries(&library(), Some(1), Some("Ruiz".into())).unwrap()), ["Ruiz family"]);
    }
}

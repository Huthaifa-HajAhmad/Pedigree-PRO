// Schema migrations. Each numbered SQL file runs once, in order, and is recorded in `_migrations`.
use rusqlite::Connection;

/// Creates the record table, then applies each migration that is not recorded yet.
pub(crate) fn run_migrations(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _migrations (
            version     INTEGER PRIMARY KEY,
            name        TEXT NOT NULL,
            applied_at  TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .map_err(|e| format!("Failed to create _migrations table: {}", e))?;

    apply_migrations(conn, MIGRATIONS)
}

/// The schema steps, in the order they run. Each SQL file is one step.
const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "001_initial",
        sql: include_str!("../../../../../lib/db/migrations/001_initial.sql"),
        backfill: None,
    },
    Migration {
        version: 2,
        name: "002_clinical_annotations",
        sql: include_str!("../../../../../lib/db/migrations/002_clinical_annotations.sql"),
        backfill: None,
    },
    Migration {
        version: 3,
        name: "003_drop_deprecated_columns",
        sql: include_str!("../../../../../lib/db/migrations/003_drop_deprecated_columns.sql"),
        backfill: None,
    },
    Migration {
        version: 4,
        name: "004_share_log",
        sql: include_str!("../../../../../lib/db/migrations/004_share_log.sql"),
        backfill: None,
    },
    Migration {
        version: 5,
        name: "005_share_links",
        sql: include_str!("../../../../../lib/db/migrations/005_share_links.sql"),
        backfill: None,
    },
    Migration {
        version: 6,
        name: "006_nodes_couple_counts",
        sql: include_str!("../../../../../lib/db/migrations/006_nodes_couple_counts.sql"),
        backfill: None,
    },
    Migration {
        version: 7,
        name: "007_profile_key_fallback",
        sql: include_str!("../../../../../lib/db/migrations/007_profile_key_fallback.sql"),
        backfill: None,
    },
    Migration {
        version: 8,
        name: "008_backfill_version_counts",
        sql: include_str!("../../../../../lib/db/migrations/008_backfill_version_counts.sql"),
        backfill: Some(crate::versions::backfill_version_counts),
    },
];

/// Code that fills in data which plain SQL cannot compute.
type Backfill = fn(&Connection) -> Result<(), String>;

/// One schema step. `sql` runs first. `backfill`, when set, runs in the same
/// transaction, so a failed backfill also undoes the schema change.
struct Migration {
    version: i32,
    name: &'static str,
    sql: &'static str,
    backfill: Option<Backfill>,
}

/// Applies each migration that is not yet recorded in `_migrations`, in order.
///
/// Each migration and its record are one transaction. A failure part-way leaves
/// the schema as it was, so the migration runs again on the next start instead of
/// failing with "duplicate column" on a half-changed database.
fn apply_migrations(conn: &Connection, migrations: &[Migration]) -> Result<(), String> {
    for migration in migrations {
        let version = migration.version;
        let already_applied: bool = conn
            .query_row(
                "SELECT COUNT(*) > 0 FROM _migrations WHERE version = ?1",
                rusqlite::params![version],
                |row| row.get(0),
            )
            .unwrap_or(false);

        if already_applied {
            continue;
        }

        // Dropping `tx` without commit rolls back everything done inside it.
        let tx = conn
            .unchecked_transaction()
            .map_err(|e| format!("Failed to start migration {}: {}", version, e))?;
        tx.execute_batch(migration.sql)
            .map_err(|e| format!("Migration {} ({}) failed: {}", version, migration.name, e))?;
        if let Some(backfill) = migration.backfill {
            backfill(&tx).map_err(|e| {
                format!("Migration {} ({}) backfill failed: {}", version, migration.name, e)
            })?;
        }
        tx.execute(
            "INSERT INTO _migrations (version, name) VALUES (?1, ?2)",
            rusqlite::params![version, migration.name],
        )
        .map_err(|e| format!("Failed to record migration {}: {}", version, e))?;
        tx.commit()
            .map_err(|e| format!("Failed to save migration {}: {}", version, e))?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn table_exists(conn: &Connection, name: &str) -> bool {
        conn.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = ?1",
            rusqlite::params![name],
            |row| row.get::<_, i64>(0),
        )
        .map(|n| n > 0)
        .unwrap_or(false)
    }

    /// A migration with plain SQL and no backfill.
    fn step(version: i32, name: &'static str, sql: &'static str) -> Migration {
        Migration { version, name, sql, backfill: None }
    }

    fn recorded_versions(conn: &Connection) -> Vec<i32> {
        let mut stmt = conn
            .prepare("SELECT version FROM _migrations ORDER BY version")
            .expect("prepare version query");
        stmt.query_map([], |row| row.get::<_, i32>(0))
            .expect("query versions")
            .map(|r| r.expect("read version"))
            .collect()
    }

    #[test]
    fn all_migrations_apply_to_a_fresh_database_once() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        run_migrations(&conn).unwrap();
        assert_eq!(recorded_versions(&conn), vec![1, 2, 3, 4, 5, 6, 7, 8]);
    }

    #[test]
    fn profile_key_fallback_migration_creates_its_table() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        assert!(table_exists(&conn, "profile_key_fallback"));
    }

    // Probe versions are well above the real ones, so they never clash with a real migration.
    #[test]
    fn failed_migration_leaves_no_partial_schema_or_record() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        let migrations = [
            step(90, "090_ok", "CREATE TABLE probe_ok (x INTEGER);"),
            step(
                91,
                "091_broken",
                "CREATE TABLE probe_partial (x INTEGER); ALTER TABLE no_such_table ADD COLUMN y INTEGER;",
            ),
        ];

        assert!(apply_migrations(&conn, &migrations).is_err());
        assert!(table_exists(&conn, "probe_ok"));
        assert!(!table_exists(&conn, "probe_partial"));
        assert_eq!(recorded_versions(&conn), vec![1, 2, 3, 4, 5, 6, 7, 8, 90]);
    }

    #[test]
    fn failed_migration_runs_cleanly_once_its_cause_is_fixed() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        let broken = [step(
            91,
            "091_broken",
            "CREATE TABLE probe_partial (x INTEGER); ALTER TABLE no_such_table ADD COLUMN y INTEGER;",
        )];
        assert!(apply_migrations(&conn, &broken).is_err());

        let fixed = [step(91, "091_fixed", "CREATE TABLE probe_partial (x INTEGER);")];
        apply_migrations(&conn, &fixed).expect("re-run must not hit 'table already exists'");
        assert!(table_exists(&conn, "probe_partial"));
        assert_eq!(recorded_versions(&conn), vec![1, 2, 3, 4, 5, 6, 7, 8, 91]);
    }

    fn fails_backfill(_: &Connection) -> Result<(), String> {
        Err("simulated backfill failure".to_string())
    }

    #[test]
    fn a_failed_backfill_rolls_back_its_schema_change() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        let migrations = [Migration {
            version: 92,
            name: "092_backfill_fails",
            sql: "CREATE TABLE probe_backfill (x INTEGER);",
            backfill: Some(fails_backfill),
        }];

        assert!(apply_migrations(&conn, &migrations).is_err());
        assert!(!table_exists(&conn, "probe_backfill"));
        assert!(!recorded_versions(&conn).contains(&92));
    }

    #[test]
    fn migration_8_fills_in_counts_for_versions_saved_before_they_existed() {
        let conn = Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        let canvas = r#"{"nodes":[{"id":"a"},{"id":"b"}],"edges":[{"type":"couple"}]}"#;
        conn.execute(
            "INSERT INTO pedigrees (title, canvas_data, canvas_hash) VALUES ('Legacy', ?1, 'h')",
            rusqlite::params![canvas],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO pedigree_versions (pedigree_id, canvas_data, canvas_hash, nodes_count, couple_count)
             VALUES (last_insert_rowid(), ?1, 'h', 0, 0)",
            rusqlite::params![canvas],
        )
        .unwrap();
        // Pretend migration 8 never ran, as for a database created before it existed.
        conn.execute("DELETE FROM _migrations WHERE version = 8", []).unwrap();

        run_migrations(&conn).unwrap();

        let counts: (i64, i64) = conn
            .query_row(
                "SELECT nodes_count, couple_count FROM pedigree_versions",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap();
        assert_eq!(counts, (2, 1));
    }
}

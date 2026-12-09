/** Runs SQL on the open browser database: statements that change rows, and queries. */

import { markDirty } from "./persistence";
import { dbState } from "./state";

/**
 * Executes a SQL statement that does not return rows (INSERT, UPDATE, DELETE).
 */
export function exec(sql: string, params?: unknown[]): void {
  const db = dbState.connection;
  if (!db) throw new Error("Database not initialized");
  const changesBefore = totalChanges();
  if (params && params.length > 0) {
    const stmt = db.prepare(sql);
    stmt.run(params);
    stmt.free();
  } else {
    db.run(sql);
  }
  // Only a statement that changed rows makes the database need saving. A DELETE
  // that matches nothing does not, so it should not trigger a full write.
  if (totalChanges() !== changesBefore) markDirty();
}

/** Rows changed by INSERT, UPDATE and DELETE since the database was opened, including changes made by triggers. */
function totalChanges(): number {
  return Number(dbState.connection.exec("SELECT total_changes()")[0].values[0][0]);
}

/**
 * Executes a SQL query and returns rows as objects.
 */
export function query<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): T[] {
  const db = dbState.connection;
  if (!db) throw new Error("Database not initialized");
  const stmt = db.prepare(sql);
  if (params && params.length > 0) {
    stmt.bind(params);
  }
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return results;
}

/**
 * Executes a SQL query and returns the first row, or null.
 */
export function queryOne<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): T | null {
  const rows = query<T>(sql, params);
  return rows.length > 0 ? rows[0]! : null;
}

/**
 * Gets the last inserted row ID.
 */
export function lastInsertRowId(): number {
  if (!dbState.connection) throw new Error("Database not initialized");
  const result = query<{ lastId: number }>("SELECT last_insert_rowid() as lastId");
  return result[0]?.lastId ?? 0;
}

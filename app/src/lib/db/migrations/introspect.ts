// Schema introspection helpers for migration idempotency checks.
//
// Every migration step needs to answer "is the database already past
// the shape I'm about to install?" before doing destructive DDL.
// Without these helpers each migration writer reimplements the
// SELECT against pragma_table_info / sqlite_master, and small
// differences (LIMIT, casing, empty-table handling) accrete.

import type * as SQLite from 'expo-sqlite';

/** True if a user table with the given name exists. */
export async function tableExists(
  db: SQLite.SQLiteDatabase,
  name: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    name,
  );
  return !!row;
}

/**
 * True if `column` is present on `table`. False when the table doesn't
 * exist. The table argument is interpolated into SQL because
 * `pragma_table_info` does not accept bound parameters in some SQLite
 * builds — callers must pass developer-trusted constants only, never
 * user input.
 */
export async function columnExists(
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM pragma_table_info('${table}') WHERE name = ?`,
    column,
  );
  return !!row;
}

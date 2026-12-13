import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type pg from "pg";

const MIGRATION_FILE = /^\d{4}_[a-z0-9_]+\.sql$/;
const MIGRATION_LOCK_KEY = 7_302_001;

export const MIGRATIONS_DIRECTORY = path.resolve(import.meta.dirname, "../../migrations");

async function pendingMigrations(client: pg.ClientBase, directory: string): Promise<string[]> {
  const applied = await client.query<{ version: string }>("SELECT version FROM schema_migrations");
  const done = new Set(applied.rows.map((row) => row.version));
  const files = (await readdir(directory)).filter((file) => MIGRATION_FILE.test(file)).sort();
  return files.filter((file) => !done.has(file));
}

async function applyMigration(
  client: pg.ClientBase,
  directory: string,
  file: string,
): Promise<void> {
  const sql = await readFile(path.join(directory, file), "utf8");
  await client.query("BEGIN");
  try {
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [file]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function runMigrations(
  client: pg.ClientBase,
  directory = MIGRATIONS_DIRECTORY,
): Promise<string[]> {
  await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
  try {
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const pending = await pendingMigrations(client, directory);
    for (const file of pending) await applyMigration(client, directory, file);
    return pending;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
  }
}

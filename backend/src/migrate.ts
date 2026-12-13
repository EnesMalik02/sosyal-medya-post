import pg from "pg";
import { loadConfig } from "./config.ts";
import { runMigrations } from "./db/migrations.ts";
import { createLogger } from "./lib/logger.ts";

const config = loadConfig();
const logger = createLogger(config.logLevel);
const client = new pg.Client({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5000,
});

try {
  await client.connect();
  const applied = await runMigrations(client);
  logger.info("Database migrations are up to date.", { applied });
} catch (error) {
  const code = (error as { code?: unknown }).code;
  logger.error("Database migration failed. Check DATABASE_URL and database readiness.", { code });
  process.exitCode = 1;
} finally {
  await client.end();
}

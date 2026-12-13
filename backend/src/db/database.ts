import pg from "pg";
import type { Logger } from "../lib/logger.ts";

const CONNECTION_TIMEOUT_MS = 1500;
const QUERY_TIMEOUT_MS = 1500;
const POOL_SIZE = 5;
const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "57P01",
  "57P02",
  "57P03",
  "08000",
  "08001",
  "08003",
  "08006",
]);

export class DatabaseUnavailableError extends Error {
  override readonly name = "DatabaseUnavailableError";
}

function isConnectionFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  return (
    (typeof code === "string" && UNAVAILABLE_CODES.has(code)) ||
    /timeout|connection terminated/i.test(error.message)
  );
}

export class Database {
  readonly #pool: pg.Pool;

  constructor(connectionString: string, logger: Logger) {
    this.#pool = new pg.Pool({
      connectionString,
      max: POOL_SIZE,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      query_timeout: QUERY_TIMEOUT_MS,
      statement_timeout: QUERY_TIMEOUT_MS,
    });
    this.#pool.on("error", () => logger.warn("Database connection interrupted."));
  }

  async query<Row extends pg.QueryResultRow>(
    text: string,
    values: unknown[] = [],
  ): Promise<pg.QueryResult<Row>> {
    try {
      return await this.#pool.query<Row>(text, values);
    } catch (error) {
      if (isConnectionFailure(error)) {
        throw new DatabaseUnavailableError("The application database is unavailable.", {
          cause: error,
        });
      }
      throw error;
    }
  }

  async ping(): Promise<void> {
    await this.query("SELECT 1");
  }

  close(): Promise<void> {
    return this.#pool.end();
  }
}

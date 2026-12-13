import { randomUUID } from "node:crypto";
import type { Database } from "../../db/database.ts";

export interface AdminAccount {
  id: string;
  email: string;
  passwordHash: string;
}

export interface AdminIdentity {
  id: string;
  email: string;
}

export interface AdminRepository {
  hasAdmin(): Promise<boolean>;
  findByEmail(email: string): Promise<AdminAccount | undefined>;
  createFirst(email: string, passwordHash: string): Promise<AdminAccount | undefined>;
  createSession(tokenHash: string, adminId: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string): Promise<AdminIdentity | undefined>;
  deleteSession(tokenHash: string): Promise<void>;
}

interface AdminAccountRow {
  id: string;
  email: string;
  password_hash: string;
}

function toAccount(row: AdminAccountRow): AdminAccount {
  return { id: row.id, email: row.email, passwordHash: row.password_hash };
}

export class PostgresAdminRepository implements AdminRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async hasAdmin(): Promise<boolean> {
    const result = await this.#database.query("SELECT 1 FROM admin_accounts LIMIT 1");
    return result.rows.length > 0;
  }

  async findByEmail(email: string): Promise<AdminAccount | undefined> {
    const result = await this.#database.query<AdminAccountRow>(
      "SELECT id, email, password_hash FROM admin_accounts WHERE email = $1",
      [email],
    );
    const [row] = result.rows;
    return row ? toAccount(row) : undefined;
  }

  async createFirst(email: string, passwordHash: string): Promise<AdminAccount | undefined> {
    const result = await this.#database.query<AdminAccountRow>(
      `INSERT INTO admin_accounts (id, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING id, email, password_hash`,
      [randomUUID(), email, passwordHash],
    );
    const [row] = result.rows;
    return row ? toAccount(row) : undefined;
  }

  async createSession(tokenHash: string, adminId: string, expiresAt: Date): Promise<void> {
    await this.#database.query("DELETE FROM admin_sessions WHERE expires_at <= now()");
    await this.#database.query(
      "INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)",
      [tokenHash, adminId, expiresAt],
    );
  }

  async findSession(tokenHash: string): Promise<AdminIdentity | undefined> {
    const result = await this.#database.query<AdminIdentity>(
      `SELECT a.id, a.email FROM admin_sessions s JOIN admin_accounts a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [tokenHash],
    );
    return result.rows[0];
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.#database.query("DELETE FROM admin_sessions WHERE token_hash = $1", [tokenHash]);
  }
}

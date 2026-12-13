import { randomUUID } from "node:crypto";
import type { Member } from "@app/contracts";
import type { Database } from "../../db/database.ts";

export interface MemberAccount extends Member {
  passwordHash: string;
}

export interface MembersRepository {
  create(username: string, passwordHash: string): Promise<MemberAccount | undefined>;
  findByUsername(username: string): Promise<MemberAccount | undefined>;
  createSession(tokenHash: string, memberId: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string): Promise<Member | undefined>;
  deleteSession(tokenHash: string): Promise<void>;
}

interface MemberRow {
  id: string;
  username: string;
  password_hash: string;
}

function toAccount(row: MemberRow): MemberAccount {
  return { id: row.id, username: row.username, passwordHash: row.password_hash };
}

export class PostgresMembersRepository implements MembersRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async create(username: string, passwordHash: string): Promise<MemberAccount | undefined> {
    const result = await this.#database.query<MemberRow>(
      `INSERT INTO members (id, username, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (username) DO NOTHING RETURNING id, username, password_hash`,
      [randomUUID(), username, passwordHash],
    );
    const [row] = result.rows;
    return row ? toAccount(row) : undefined;
  }

  async findByUsername(username: string): Promise<MemberAccount | undefined> {
    const result = await this.#database.query<MemberRow>(
      "SELECT id, username, password_hash FROM members WHERE username = $1",
      [username],
    );
    const [row] = result.rows;
    return row ? toAccount(row) : undefined;
  }

  async createSession(tokenHash: string, memberId: string, expiresAt: Date): Promise<void> {
    await this.#database.query("DELETE FROM member_sessions WHERE expires_at <= now()");
    await this.#database.query(
      "INSERT INTO member_sessions (token_hash, member_id, expires_at) VALUES ($1, $2, $3)",
      [tokenHash, memberId, expiresAt],
    );
  }

  async findSession(tokenHash: string): Promise<Member | undefined> {
    const result = await this.#database.query<Member>(
      `SELECT m.id, m.username FROM member_sessions s JOIN members m ON m.id = s.member_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [tokenHash],
    );
    return result.rows[0];
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.#database.query("DELETE FROM member_sessions WHERE token_hash = $1", [tokenHash]);
  }
}

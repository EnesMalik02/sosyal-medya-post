import { randomUUID } from "node:crypto";
import type { ContactMessage, ContactStatus } from "@app/contracts";
import type { Database } from "../../db/database.ts";
import type { StatusStore } from "../../lib/status.ts";

export interface NewContactMessage {
  name: string;
  email: string;
  phone: string;
  message: string;
  receivedAt?: Date;
}

export interface ContactRepository extends StatusStore<ContactStatus, ContactMessage> {
  list(limit: number): Promise<ContactMessage[]>;
  create(message: NewContactMessage): Promise<ContactMessage>;
}

interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: ContactStatus;
  created_at: Date;
}

const COLUMNS = "id, name, email, phone, message, status, created_at";

function toContactMessage(row: ContactMessageRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export class PostgresContactRepository implements ContactRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async list(limit: number): Promise<ContactMessage[]> {
    const result = await this.#database.query<ContactMessageRow>(
      `SELECT ${COLUMNS} FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT $1`,
      [limit],
    );
    return result.rows.map(toContactMessage);
  }

  async find(id: string): Promise<ContactMessage | undefined> {
    const result = await this.#database.query<ContactMessageRow>(
      `SELECT ${COLUMNS} FROM contact_messages WHERE id = $1`,
      [id],
    );
    const [row] = result.rows;
    return row ? toContactMessage(row) : undefined;
  }

  async create(message: NewContactMessage): Promise<ContactMessage> {
    const result = await this.#database.query<ContactMessageRow>(
      `INSERT INTO contact_messages (id, name, email, phone, message, created_at)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6, now())) RETURNING ${COLUMNS}`,
      [
        randomUUID(),
        message.name,
        message.email,
        message.phone,
        message.message,
        message.receivedAt ?? null,
      ],
    );
    const [row] = result.rows;
    if (!row) throw new Error("The database did not return the saved message.");
    return toContactMessage(row);
  }

  async updateStatus(
    id: string,
    from: ContactStatus,
    to: ContactStatus,
  ): Promise<ContactMessage | undefined> {
    const result = await this.#database.query<ContactMessageRow>(
      `UPDATE contact_messages SET status = $3 WHERE id = $1 AND status = $2 RETURNING ${COLUMNS}`,
      [id, from, to],
    );
    const [row] = result.rows;
    return row ? toContactMessage(row) : undefined;
  }
}

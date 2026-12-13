import { randomUUID } from "node:crypto";
import type { Note } from "@app/contracts";
import type { Database } from "../../db/database.ts";

export interface NotesRepository {
  list(limit: number): Promise<Note[]>;
  create(text: string): Promise<Note>;
  delete(id: string): Promise<boolean>;
}

interface NoteRow {
  id: string;
  text: string;
  created_at: Date;
}

const COLUMNS = "id, text, created_at";

function toNote(row: NoteRow): Note {
  return { id: row.id, text: row.text, createdAt: row.created_at.toISOString() };
}

export class PostgresNotesRepository implements NotesRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async list(limit: number): Promise<Note[]> {
    const result = await this.#database.query<NoteRow>(
      `SELECT ${COLUMNS} FROM notes ORDER BY created_at DESC, id DESC LIMIT $1`,
      [limit],
    );
    return result.rows.map(toNote);
  }

  async create(text: string): Promise<Note> {
    const result = await this.#database.query<NoteRow>(
      `INSERT INTO notes (id, text) VALUES ($1, $2) RETURNING ${COLUMNS}`,
      [randomUUID(), text],
    );
    const [row] = result.rows;
    if (!row) throw new Error("The database did not return the created note.");
    return toNote(row);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.#database.query("DELETE FROM notes WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }
}

import { randomUUID } from "node:crypto";
import type { Post } from "@app/contracts";
import type { Database } from "../../db/database.ts";

export interface PostRecord {
  id: string;
  memberId: string;
}

export interface PostsRepository {
  list(limit: number): Promise<Post[]>;
  create(memberId: string, text: string, createdAt?: Date): Promise<Post>;
  findOwner(id: string): Promise<PostRecord | undefined>;
  delete(id: string, memberId: string): Promise<boolean>;
}

interface PostRow {
  id: string;
  text: string;
  created_at: Date;
  member_id: string;
  username: string;
}

const SELECT_POSTS = `SELECT p.id, p.text, p.created_at, p.member_id, m.username
  FROM posts p JOIN members m ON m.id = p.member_id`;

function toPost(row: PostRow): Post {
  return {
    id: row.id,
    text: row.text,
    createdAt: row.created_at.toISOString(),
    author: { id: row.member_id, username: row.username },
  };
}

export class PostgresPostsRepository implements PostsRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async list(limit: number): Promise<Post[]> {
    const result = await this.#database.query<PostRow>(
      `${SELECT_POSTS} ORDER BY p.created_at DESC, p.id DESC LIMIT $1`,
      [limit],
    );
    return result.rows.map(toPost);
  }

  async create(memberId: string, text: string, createdAt = new Date()): Promise<Post> {
    const id = randomUUID();
    await this.#database.query(
      "INSERT INTO posts (id, member_id, text, created_at) VALUES ($1, $2, $3, $4)",
      [id, memberId, text, createdAt],
    );
    const result = await this.#database.query<PostRow>(`${SELECT_POSTS} WHERE p.id = $1`, [id]);
    const [row] = result.rows;
    if (!row) throw new Error("The database did not return the created post.");
    return toPost(row);
  }

  async findOwner(id: string): Promise<PostRecord | undefined> {
    const result = await this.#database.query<{ id: string; member_id: string }>(
      "SELECT id, member_id FROM posts WHERE id = $1",
      [id],
    );
    const [row] = result.rows;
    return row ? { id: row.id, memberId: row.member_id } : undefined;
  }

  async delete(id: string, memberId: string): Promise<boolean> {
    const result = await this.#database.query(
      "DELETE FROM posts WHERE id = $1 AND member_id = $2",
      [id, memberId],
    );
    return (result.rowCount ?? 0) > 0;
  }
}

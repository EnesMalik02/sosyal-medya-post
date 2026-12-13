import { businessProfileSchema, type BusinessProfile, type BusinessSettings } from "@app/contracts";
import type { Database } from "../../db/database.ts";
import type { Logger } from "../../lib/logger.ts";

export interface BusinessSettingsRepository {
  get(): Promise<BusinessSettings | undefined>;
  save(profile: BusinessProfile): Promise<BusinessSettings>;
}

interface BusinessSettingsRow {
  profile: unknown;
  updated_at: Date;
}

export class PostgresBusinessSettingsRepository implements BusinessSettingsRepository {
  readonly #database: Pick<Database, "query">;
  readonly #logger: Logger;

  constructor(database: Pick<Database, "query">, logger: Logger) {
    this.#database = database;
    this.#logger = logger;
  }

  async get(): Promise<BusinessSettings | undefined> {
    const result = await this.#database.query<BusinessSettingsRow>(
      "SELECT profile, updated_at FROM business_settings WHERE id = 1",
    );
    const [row] = result.rows;
    if (!row) return undefined;
    const profile = businessProfileSchema.safeParse(row.profile);
    if (!profile.success) {
      this.#logger.warn("Stored business settings do not match the schema; showing empty ones.", {
        fields: [...new Set(profile.error.issues.map((issue) => issue.path.join(".")))],
      });
      return undefined;
    }
    return { ...profile.data, updatedAt: row.updated_at.toISOString() };
  }

  async save(profile: BusinessProfile): Promise<BusinessSettings> {
    const result = await this.#database.query<{ updated_at: Date }>(
      `INSERT INTO business_settings (id, profile, updated_at) VALUES (1, $1::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET profile = EXCLUDED.profile, updated_at = EXCLUDED.updated_at
       RETURNING updated_at`,
      [JSON.stringify(profile)],
    );
    const [row] = result.rows;
    if (!row) throw new Error("The database did not return the saved business settings.");
    return { ...profile, updatedAt: row.updated_at.toISOString() };
  }
}

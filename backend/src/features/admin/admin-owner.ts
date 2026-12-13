import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { emailAddressSchema } from "@app/contracts";
import type { Logger } from "../../lib/logger.ts";
import { isPasswordHash } from "../../lib/secrets.ts";

export type AdminSetupAccess = "open" | "owner-only" | "closed";

export interface AdminOwner {
  email: string;
  passwordHash: string;
}

export interface AdminOwnerStore {
  remember(owner: AdminOwner): Promise<void>;
}

const OWNER_RECORD_VERSION = 1;

export function parseAdminOwner(email: unknown, passwordHash: unknown): AdminOwner | undefined {
  if (typeof passwordHash !== "string" || !isPasswordHash(passwordHash)) return undefined;
  const parsed = emailAddressSchema.safeParse(email);
  return parsed.success ? { email: parsed.data, passwordHash } : undefined;
}

export class FileAdminOwnerStore implements AdminOwnerStore {
  readonly #file: string;
  readonly #logger: Logger;

  constructor(file: string, logger: Logger) {
    this.#file = file;
    this.#logger = logger;
  }

  async remember(owner: AdminOwner): Promise<void> {
    try {
      if (await this.#holds(owner)) return;
      await mkdir(path.dirname(this.#file), { recursive: true });
      const temporary = `${this.#file}.${randomBytes(8).toString("hex")}.tmp`;
      const record = {
        version: OWNER_RECORD_VERSION,
        email: owner.email,
        passwordHash: owner.passwordHash,
      };
      try {
        await writeFile(temporary, `${JSON.stringify(record, null, 2)}\n`, {
          mode: 0o600,
          flag: "wx",
        });
        await rename(temporary, this.#file);
      } finally {
        await rm(temporary, { force: true });
      }
    } catch (error) {
      this.#logger.warn("The admin owner was not kept for publishing.", {
        error: error instanceof Error ? error.name : typeof error,
      });
    }
  }

  async #holds(owner: AdminOwner): Promise<boolean> {
    try {
      const stored: unknown = JSON.parse(await readFile(this.#file, "utf8"));
      if (typeof stored !== "object" || stored === null) return false;
      const record = stored as Record<string, unknown>;
      return (
        record.version === OWNER_RECORD_VERSION &&
        record.email === owner.email &&
        record.passwordHash === owner.passwordHash
      );
    } catch {
      return false;
    }
  }
}

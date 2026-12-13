import { randomUUID } from "node:crypto";
import type {
  AdminAccount,
  AdminIdentity,
  AdminRepository,
} from "../../src/features/admin/admin.repository.ts";

interface StoredSession {
  adminId: string;
  expiresAt: Date;
}

export class InMemoryAdminRepository implements AdminRepository {
  readonly accounts: AdminAccount[] = [];
  readonly sessions = new Map<string, StoredSession>();

  hasAdmin(): Promise<boolean> {
    return Promise.resolve(this.accounts.length > 0);
  }

  findByEmail(email: string): Promise<AdminAccount | undefined> {
    return Promise.resolve(this.accounts.find((account) => account.email === email));
  }

  createFirst(email: string, passwordHash: string): Promise<AdminAccount | undefined> {
    if (this.accounts.length > 0) return Promise.resolve(undefined);
    const account = { id: randomUUID(), email, passwordHash };
    this.accounts.push(account);
    return Promise.resolve(account);
  }

  createSession(tokenHash: string, adminId: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { adminId, expiresAt });
    return Promise.resolve();
  }

  findSession(tokenHash: string): Promise<AdminIdentity | undefined> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt.getTime() <= Date.now()) return Promise.resolve(undefined);
    const account = this.accounts.find((item) => item.id === session.adminId);
    return Promise.resolve(account && { id: account.id, email: account.email });
  }

  deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
    return Promise.resolve();
  }
}

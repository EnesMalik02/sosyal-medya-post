import { randomUUID } from "node:crypto";
import type { Member } from "@app/contracts";
import type {
  MemberAccount,
  MembersRepository,
} from "../../src/features/members/members.repository.ts";

interface StoredSession {
  memberId: string;
  expiresAt: Date;
}

export class InMemoryMembersRepository implements MembersRepository {
  readonly accounts: MemberAccount[] = [];
  readonly sessions = new Map<string, StoredSession>();

  create(username: string, passwordHash: string): Promise<MemberAccount | undefined> {
    if (this.accounts.some((account) => account.username === username)) {
      return Promise.resolve(undefined);
    }
    const account = { id: randomUUID(), username, passwordHash };
    this.accounts.push(account);
    return Promise.resolve(account);
  }

  findByUsername(username: string): Promise<MemberAccount | undefined> {
    return Promise.resolve(this.accounts.find((account) => account.username === username));
  }

  createSession(tokenHash: string, memberId: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { memberId, expiresAt });
    return Promise.resolve();
  }

  findSession(tokenHash: string): Promise<Member | undefined> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt.getTime() <= Date.now()) return Promise.resolve(undefined);
    const account = this.accounts.find((item) => item.id === session.memberId);
    return Promise.resolve(account && { id: account.id, username: account.username });
  }

  deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
    return Promise.resolve();
  }
}

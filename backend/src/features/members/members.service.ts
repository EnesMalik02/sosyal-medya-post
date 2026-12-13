import type { Member, RegisterMemberInput, SignInMemberInput } from "@app/contracts";
import { ConflictError, UnauthorizedError } from "../../lib/errors.ts";
import { hashPassword, hashToken, newToken, verifyPassword } from "../../lib/secrets.ts";
import type { MemberAccount, MembersRepository } from "./members.repository.ts";

export const MEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface IssuedMemberSession {
  token: string;
  expiresAt: Date;
  member: Member;
}

const SIGN_IN_FAILED = "Kullanıcı adı ya da şifre doğru değil.";

function publicMember(account: Member): Member {
  return { id: account.id, username: account.username };
}

export class MembersService {
  readonly #repository: MembersRepository;
  readonly #now: () => Date;
  readonly #decoyHash: Promise<string>;

  constructor(repository: MembersRepository, now: () => Date = () => new Date()) {
    this.#repository = repository;
    this.#now = now;
    this.#decoyHash = hashPassword(newToken());
  }

  async register(input: RegisterMemberInput): Promise<IssuedMemberSession> {
    const account = await this.#repository.create(
      input.username,
      await hashPassword(input.password),
    );
    if (!account) throw new ConflictError("Bu kullanıcı adı alınmış, başka bir tane dene.");
    return this.#issue(account);
  }

  async signIn(input: SignInMemberInput): Promise<IssuedMemberSession> {
    const account = await this.#repository.findByUsername(input.username);
    const valid = await verifyPassword(
      input.password,
      account?.passwordHash ?? (await this.#decoyHash),
    );
    if (!account || !valid) throw new UnauthorizedError(SIGN_IN_FAILED);
    return this.#issue(account);
  }

  async signOut(token: string | undefined): Promise<void> {
    if (token) await this.#repository.deleteSession(hashToken(token));
  }

  async authenticate(token: string | undefined): Promise<Member | undefined> {
    return token ? this.#repository.findSession(hashToken(token)) : undefined;
  }

  async requireMember(token: string | undefined): Promise<Member> {
    const member = await this.authenticate(token);
    if (!member) throw new UnauthorizedError("Bunu yapmak için giriş yapmalısın.");
    return member;
  }

  async #issue(account: MemberAccount): Promise<IssuedMemberSession> {
    const token = newToken();
    const expiresAt = new Date(this.#now().getTime() + MEMBER_SESSION_TTL_MS);
    await this.#repository.createSession(hashToken(token), account.id, expiresAt);
    return { token, expiresAt, member: publicMember(account) };
  }
}

import type { AdminSession, AdminSetupInput, AdminSignInInput } from "@app/contracts";
import { ConflictError, ForbiddenError, UnauthorizedError } from "../../lib/errors.ts";
import { hashPassword, hashToken, newToken, verifyPassword } from "../../lib/secrets.ts";
import type { AdminOwner, AdminOwnerStore, AdminSetupAccess } from "./admin-owner.ts";
import type { AdminAccount, AdminIdentity, AdminRepository } from "./admin.repository.ts";

export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface IssuedSession {
  token: string;
  expiresAt: Date;
  session: AdminSession;
}

export interface AdminViewer {
  owner: boolean;
}

export interface AdminServiceOptions {
  setup: AdminSetupAccess;
  owner?: AdminOwner;
  ownerStore?: AdminOwnerStore;
  now?: () => Date;
}

const VISITOR: AdminViewer = { owner: false };

const SIGN_IN_FAILED = "The e-mail address or password is not correct.";

export class AdminService {
  readonly #repository: AdminRepository;
  readonly #setup: AdminSetupAccess;
  readonly #owner: AdminOwner | undefined;
  readonly #ownerStore: AdminOwnerStore | undefined;
  readonly #now: () => Date;
  readonly #decoyHash: Promise<string>;

  constructor(repository: AdminRepository, options: AdminServiceOptions) {
    this.#repository = repository;
    this.#setup = options.setup;
    this.#owner = options.owner;
    this.#ownerStore = options.ownerStore;
    this.#now = options.now ?? (() => new Date());
    this.#decoyHash = hashPassword(newToken());
  }

  async session(token: string | undefined, viewer: AdminViewer = VISITOR): Promise<AdminSession> {
    const admin = await this.authenticate(token);
    if (admin) return { status: "signed-in", email: admin.email };
    if (await this.#hasAdmin()) return { status: "signed-out" };
    return { status: this.#setupOpen(viewer) ? "setup-required" : "setup-unavailable" };
  }

  async authenticate(token: string | undefined): Promise<AdminIdentity | undefined> {
    return token ? this.#repository.findSession(hashToken(token)) : undefined;
  }

  async requireAdmin(token: string | undefined): Promise<AdminIdentity> {
    const admin = await this.authenticate(token);
    if (!admin) throw new UnauthorizedError("Sign in to the admin panel to continue.");
    return admin;
  }

  async setUp(input: AdminSetupInput, viewer: AdminViewer = VISITOR): Promise<IssuedSession> {
    if (!this.#setupOpen(viewer)) throw new ForbiddenError("Admin setup is closed.");
    if (await this.#hasAdmin()) throw new ConflictError("The admin account already exists.");
    const account = await this.#repository.createFirst(
      input.email,
      await hashPassword(input.password),
    );
    if (!account) throw new ConflictError("The admin account already exists.");
    await this.#keepOwner(account);
    return this.#issue(account);
  }

  async signIn(input: AdminSignInInput): Promise<IssuedSession> {
    if (this.#owner) await this.#hasAdmin();
    const account = await this.#repository.findByEmail(input.email);
    const stored = account?.passwordHash ?? (await this.#decoyHash);
    const valid = await verifyPassword(input.password, stored);
    if (!account || !valid) throw new UnauthorizedError(SIGN_IN_FAILED);
    await this.#keepOwner(account);
    return this.#issue(account);
  }

  async signOut(token: string | undefined): Promise<void> {
    if (token) await this.#repository.deleteSession(hashToken(token));
  }

  #setupOpen(viewer: AdminViewer): boolean {
    return this.#setup === "open" || (this.#setup === "owner-only" && viewer.owner);
  }

  async #hasAdmin(): Promise<boolean> {
    if (await this.#repository.hasAdmin()) return true;
    if (!this.#owner) return false;
    await this.#repository.createFirst(this.#owner.email, this.#owner.passwordHash);
    return true;
  }

  async #keepOwner(account: AdminAccount): Promise<void> {
    await this.#ownerStore?.remember({ email: account.email, passwordHash: account.passwordHash });
  }

  async #issue(account: AdminIdentity): Promise<IssuedSession> {
    const token = newToken();
    const expiresAt = new Date(this.#now().getTime() + ADMIN_SESSION_TTL_MS);
    await this.#repository.createSession(hashToken(token), account.id, expiresAt);
    return { token, expiresAt, session: { status: "signed-in", email: account.email } };
  }
}

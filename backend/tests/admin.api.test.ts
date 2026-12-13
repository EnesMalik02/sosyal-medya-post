import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { adminSessionSchema } from "@app/contracts";
import type { AdminOwner, AdminOwnerStore } from "../src/features/admin/admin-owner.ts";
import { hashPassword } from "../src/lib/secrets.ts";
import {
  ADMIN_SETUP,
  OWNER_HEADERS,
  TEST_ADMIN,
  getWithCookie,
  postJson,
  requestSetup,
  sessionCookie,
  setUpAdmin,
  withServer,
  type TestServer,
} from "./support/test-server.ts";

async function sessionStatus(
  server: TestServer,
  cookie = "",
  headers: Record<string, string> = {},
): Promise<string> {
  const response = await fetch(`${server.url}/api/admin/session`, {
    headers: cookie ? { ...headers, Cookie: cookie } : headers,
  });
  return adminSessionSchema.parse(await response.json()).status;
}

function signIn(server: TestServer, password = TEST_ADMIN.password): Promise<Response> {
  return postJson(`${server.url}/api/admin/sign-in`, { email: TEST_ADMIN.email, password });
}

async function publishedOwner(): Promise<AdminOwner> {
  return { email: TEST_ADMIN.email, passwordHash: await hashPassword(TEST_ADMIN.password) };
}

class RecordingOwnerStore implements AdminOwnerStore {
  readonly remembered: AdminOwner[] = [];

  remember(owner: AdminOwner): Promise<void> {
    this.remembered.push(owner);
    return Promise.resolve();
  }
}

describe("admin panel access", () => {
  test("keeps setup closed for everyone on a published site", () =>
    withServer({ adminSetup: "closed" }, async (server) => {
      assert.equal(await sessionStatus(server), "setup-unavailable");
      assert.equal(await sessionStatus(server, "", OWNER_HEADERS), "setup-unavailable");
      const response = await requestSetup(server, {}, OWNER_HEADERS);
      assert.equal(response.status, 403);
      assert.equal(server.admin.accounts.length, 0);
    }));

  test("opens setup in the preview only to the owner's own session", () =>
    withServer({ adminSetup: "owner-only" }, async (server) => {
      assert.equal(await sessionStatus(server), "setup-unavailable");
      const guessed = await sessionStatus(server, "", { "X-Komuta-Preview-Owner": "yes" });
      assert.equal(guessed, "setup-unavailable");
      const visitor = await requestSetup(server);
      assert.equal(visitor.status, 403);
      assert.equal(server.admin.accounts.length, 0);
      assert.equal(await sessionStatus(server, "", OWNER_HEADERS), "setup-required");
      const owner = await requestSetup(server, {}, OWNER_HEADERS);
      assert.equal(owner.status, 201);
      assert.equal(server.admin.accounts.length, 1);
      assert.equal(await sessionStatus(server, sessionCookie(owner)), "signed-in");
    }));

  test("asks for no code, only the owner's own e-mail address and password", () =>
    withServer(ADMIN_SETUP, async (server) => {
      assert.equal(await sessionStatus(server), "setup-required");
      const response = await postJson(`${server.url}/api/admin/setup`, TEST_ADMIN);
      assert.equal(response.status, 201);
      assert.equal(server.admin.accounts[0]?.email, TEST_ADMIN.email);
    }));

  test("creates the first admin once, signs them in and then closes setup", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const cookie = await setUpAdmin(server);
      assert.equal(await sessionStatus(server, cookie), "signed-in");
      assert.equal(await sessionStatus(server), "signed-out");
      assert.notEqual(server.admin.accounts[0]?.passwordHash, TEST_ADMIN.password);
      const again = await requestSetup(server, {
        email: "second@example.com",
        password: "another long password",
      });
      assert.equal(again.status, 409);
      assert.equal(server.admin.accounts.length, 1);
    }));

  test("keeps the owner's account in the preview so publishing can carry it", () => {
    const store = new RecordingOwnerStore();
    return withServer({ adminSetup: "owner-only", adminOwnerStore: store }, async (server) => {
      const visitor = await requestSetup(server);
      assert.equal(visitor.status, 403);
      assert.deepEqual(store.remembered, []);
      assert.equal((await requestSetup(server, {}, OWNER_HEADERS)).status, 201);
      const [account] = server.admin.accounts;
      assert.ok(account);
      assert.deepEqual(store.remembered, [
        { email: TEST_ADMIN.email, passwordHash: account.passwordHash },
      ]);
      assert.equal((await signIn(server, "wrong password")).status, 401);
      assert.equal(store.remembered.length, 1);
      assert.equal((await signIn(server)).status, 200);
      assert.equal(store.remembered.length, 2);
    });
  });

  test("lets the published owner sign in with the password chosen in the preview", async () => {
    const owner = await publishedOwner();
    return withServer({ adminSetup: "closed", adminOwner: owner }, async (server) => {
      assert.equal(await sessionStatus(server), "signed-out");
      assert.deepEqual(
        server.admin.accounts.map(({ email, passwordHash }) => ({ email, passwordHash })),
        [owner],
      );
      assert.equal((await requestSetup(server, {}, OWNER_HEADERS)).status, 403);
      assert.equal((await signIn(server, "wrong password")).status, 401);
      const signedIn = await signIn(server);
      assert.equal(signedIn.status, 200);
      assert.equal(await sessionStatus(server, sessionCookie(signedIn)), "signed-in");
      assert.equal(server.admin.accounts.length, 1);
    });
  });

  test("signs the published owner in even before any page asked for the session", async () => {
    const owner = await publishedOwner();
    return withServer({ adminSetup: "closed", adminOwner: owner }, async (server) => {
      assert.equal((await signIn(server)).status, 200);
    });
  });

  test("never replaces an admin who already exists with the published owner", async () => {
    const owner = await publishedOwner();
    return withServer({ adminSetup: "closed", adminOwner: owner }, async (server) => {
      const existing = await server.admin.createFirst(
        "earlier@example.com",
        await hashPassword("earlier long password"),
      );
      assert.ok(existing);
      assert.equal(await sessionStatus(server), "signed-out");
      assert.equal((await signIn(server)).status, 401);
      assert.deepEqual(
        server.admin.accounts.map((account) => account.email),
        ["earlier@example.com"],
      );
    });
  });

  test("sets an http-only, same-site session cookie scoped to the admin API", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const response = await requestSetup(server);
      const header = response.headers.getSetCookie().join("\n");
      assert.match(header, /HttpOnly/i);
      assert.match(header, /SameSite=Strict/i);
      assert.match(header, /Path=\/api\/admin/);
    }));

  test("rejects a short password during setup", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const response = await requestSetup(server, { password: "short" });
      assert.equal(response.status, 400);
    }));

  test("signs in with the right password only and signs out", () =>
    withServer(ADMIN_SETUP, async (server) => {
      await setUpAdmin(server);
      const wrong = await signIn(server, "wrong password");
      assert.equal(wrong.status, 401);
      const unknown = await postJson(`${server.url}/api/admin/sign-in`, {
        email: "someone@example.com",
        password: TEST_ADMIN.password,
      });
      assert.equal(unknown.status, 401);
      const signedIn = await postJson(`${server.url}/api/admin/sign-in`, {
        email: "  OWNER@example.com ",
        password: TEST_ADMIN.password,
      });
      assert.equal(signedIn.status, 200);
      const cookie = sessionCookie(signedIn);
      assert.equal(await sessionStatus(server, cookie), "signed-in");
      const signedOut = await postJson(`${server.url}/api/admin/sign-out`, {}, cookie);
      assert.equal(signedOut.status, 200);
      assert.equal(adminSessionSchema.parse(await signedOut.json()).status, "signed-out");
      assert.equal(await sessionStatus(server, cookie), "signed-out");
    }));

  test("limits repeated sign-in attempts", () =>
    withServer({ ...ADMIN_SETUP, signInLimit: 2 }, async (server) => {
      const attempt = () => signIn(server, "wrong password");
      assert.equal((await attempt()).status, 401);
      assert.equal((await attempt()).status, 401);
      const limited = await attempt();
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get("retry-after")) > 0);
    }));

  test("protects admin routes from visitors without a session", () =>
    withServer(ADMIN_SETUP, async (server) => {
      for (const path of ["/api/admin/contact-messages", "/api/admin/unknown"]) {
        const response = await fetch(`${server.url}${path}`);
        assert.equal(response.status, 401);
      }
      const forged = await getWithCookie(
        `${server.url}/api/admin/contact-messages`,
        "admin_session=forged-token",
      );
      assert.equal(forged.status, 401);
    }));
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.ts";
import { hashPassword } from "../src/lib/secrets.ts";

const DATABASE_URL = "postgres://app@localhost/app";

test("requires DATABASE_URL and applies defaults", () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL is required/);
  assert.deepEqual(loadConfig({ DATABASE_URL }), {
    databaseUrl: DATABASE_URL,
    host: "127.0.0.1",
    port: 8000,
    logLevel: "info",
    serveFrontend: false,
    secureCookies: false,
    trustProxyHops: 0,
    adminSetup: "open",
    adminOwner: undefined,
    adminOwnerRejected: false,
    seedSampleData: false,
  });
});

test("serves the built frontend only in production", () => {
  const production = loadConfig({ DATABASE_URL, NODE_ENV: "production" });
  assert.equal(production.serveFrontend, true);
  assert.equal(production.secureCookies, true);
  assert.equal(loadConfig({ DATABASE_URL, NODE_ENV: "test" }).serveFrontend, false);
});

test("sends secure cookies in production and inside a Komuta preview", () => {
  const preview = loadConfig({ DATABASE_URL, SANDBOX_PREVIEW_HOST: "s-1.preview.example.net" });
  assert.equal(preview.secureCookies, true);
  assert.equal(preview.serveFrontend, false);
  assert.equal(loadConfig({ DATABASE_URL, NODE_ENV: "test" }).secureCookies, false);
});

test("trusts no proxy unless TRUST_PROXY_HOPS is set", () => {
  assert.equal(loadConfig({ DATABASE_URL }).trustProxyHops, 0);
  assert.equal(loadConfig({ DATABASE_URL, TRUST_PROXY_HOPS: "1" }).trustProxyHops, 1);
});

test("opens admin setup to the owner in a preview and never on a published site", () => {
  const previewHost = "s-1.preview.example.net";
  assert.equal(loadConfig({ DATABASE_URL }).adminSetup, "open");
  assert.equal(loadConfig({ DATABASE_URL, HOST: "localhost" }).adminSetup, "open");
  assert.equal(loadConfig({ DATABASE_URL, HOST: "0.0.0.0" }).adminSetup, "closed");
  assert.equal(
    loadConfig({ DATABASE_URL, SANDBOX_PREVIEW_HOST: previewHost }).adminSetup,
    "owner-only",
  );
  assert.equal(
    loadConfig({ DATABASE_URL, SANDBOX_PREVIEW_HOST: previewHost, HOST: "0.0.0.0" }).adminSetup,
    "owner-only",
  );
  assert.equal(loadConfig({ DATABASE_URL, NODE_ENV: "production" }).adminSetup, "closed");
  assert.equal(
    loadConfig({ DATABASE_URL, NODE_ENV: "production", SANDBOX_PREVIEW_HOST: previewHost })
      .adminSetup,
    "closed",
  );
  assert.equal(loadConfig({ DATABASE_URL, ADMIN_SETUP_CODE: "old-code" }).adminSetup, "open");
});

test("reads the published owner and ignores one that is not valid", async () => {
  const passwordHash = await hashPassword("correct horse battery");
  const published = loadConfig({
    DATABASE_URL,
    NODE_ENV: "production",
    ADMIN_OWNER_EMAIL: " Owner@Example.com ",
    ADMIN_OWNER_PASSWORD_HASH: passwordHash,
  });
  assert.deepEqual(published.adminOwner, { email: "owner@example.com", passwordHash });
  assert.equal(published.adminOwnerRejected, false);
  for (const environment of [
    { ADMIN_OWNER_EMAIL: "owner@example.com" },
    { ADMIN_OWNER_PASSWORD_HASH: passwordHash },
    { ADMIN_OWNER_EMAIL: "owner@example.com", ADMIN_OWNER_PASSWORD_HASH: "correct horse" },
    { ADMIN_OWNER_EMAIL: "not an address", ADMIN_OWNER_PASSWORD_HASH: passwordHash },
  ]) {
    const config = loadConfig({ DATABASE_URL, NODE_ENV: "production", ...environment });
    assert.equal(config.adminOwner, undefined);
    assert.equal(config.adminOwnerRejected, true);
  }
  const empty = loadConfig({ DATABASE_URL, ADMIN_OWNER_EMAIL: " ", ADMIN_OWNER_PASSWORD_HASH: "" });
  assert.equal(empty.adminOwner, undefined);
  assert.equal(empty.adminOwnerRejected, false);
});

test("seeds sample data only inside a Komuta preview and never in production", () => {
  const previewHost = "s-1.preview.example.net";
  assert.equal(loadConfig({ DATABASE_URL }).seedSampleData, false);
  assert.equal(
    loadConfig({ DATABASE_URL, SANDBOX_PREVIEW_HOST: previewHost }).seedSampleData,
    true,
  );
  assert.equal(
    loadConfig({ DATABASE_URL, SANDBOX_PREVIEW_HOST: previewHost, NODE_ENV: "production" })
      .seedSampleData,
    false,
  );
});

test("never echoes configuration values in errors", () => {
  assert.throws(
    () =>
      loadConfig({
        DATABASE_URL: "postgres://user:secret@localhost/app",
        PORT: "not-a-port",
        ADMIN_OWNER_PASSWORD_HASH: "hidden-hash",
      }),
    (error: Error) =>
      error.message.includes("PORT") &&
      !error.message.includes("secret") &&
      !error.message.includes("hidden-hash"),
  );
});

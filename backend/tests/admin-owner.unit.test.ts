import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { FileAdminOwnerStore, parseAdminOwner } from "../src/features/admin/admin-owner.ts";
import { createLogger } from "../src/lib/logger.ts";
import { hashPassword } from "../src/lib/secrets.ts";

let directory = "";
let passwordHash = "";
const warnings: string[] = [];
const logger = createLogger("warn", (line) => warnings.push(line));

before(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "admin-owner-"));
  passwordHash = await hashPassword("correct horse battery");
});

after(() => rm(directory, { recursive: true, force: true }));

test("keeps the owner in a private file that publishing reads", async () => {
  const file = path.join(directory, "project", ".komuta", "admin-owner.json");
  const store = new FileAdminOwnerStore(file, logger);
  await store.remember({ email: "owner@example.com", passwordHash });
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), {
    version: 1,
    email: "owner@example.com",
    passwordHash,
  });
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(path.dirname(file)), ["admin-owner.json"]);
});

test("rewrites the file only when the owner's details change", async () => {
  const file = path.join(directory, "again", "admin-owner.json");
  const store = new FileAdminOwnerStore(file, logger);
  await store.remember({ email: "owner@example.com", passwordHash });
  const first = await stat(file);
  await store.remember({ email: "owner@example.com", passwordHash });
  assert.equal((await stat(file)).ino, first.ino);
  const changed = await hashPassword("another long password");
  await store.remember({ email: "owner@example.com", passwordHash: changed });
  assert.equal(JSON.parse(await readFile(file, "utf8")).passwordHash, changed);
});

test("never fails sign-in when the file cannot be written", async () => {
  const blocked = path.join(directory, "blocked");
  const store = new FileAdminOwnerStore(path.join(blocked, "admin-owner.json"), logger);
  await new FileAdminOwnerStore(blocked, logger).remember({
    email: "owner@example.com",
    passwordHash,
  });
  warnings.length = 0;
  await store.remember({ email: "owner@example.com", passwordHash });
  assert.equal(warnings.length, 1);
  assert.ok(!warnings.join("\n").includes(passwordHash));
});

test("accepts only a well-formed owner", () => {
  assert.deepEqual(parseAdminOwner(" Owner@Example.com ", passwordHash), {
    email: "owner@example.com",
    passwordHash,
  });
  assert.equal(parseAdminOwner("owner@example.com", "correct horse battery"), undefined);
  assert.equal(parseAdminOwner("owner@example.com", undefined), undefined);
  assert.equal(parseAdminOwner("not an address", passwordHash), undefined);
  assert.equal(parseAdminOwner(undefined, passwordHash), undefined);
});

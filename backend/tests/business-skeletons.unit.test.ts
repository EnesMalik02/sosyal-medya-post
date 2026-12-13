import assert from "node:assert/strict";
import { test } from "node:test";
import { canChangeStatus, requestWorkflow, type RequestStatus } from "@app/contracts";
import { seedSampleData } from "../src/db/sample-data.ts";
import { PostgresBusinessSettingsRepository } from "../src/features/business-settings/business-settings.repository.ts";
import { ConflictError, NotFoundError } from "../src/lib/errors.ts";
import { createLogger } from "../src/lib/logger.ts";
import { hashPassword, isPasswordHash, verifyPassword } from "../src/lib/secrets.ts";
import { changeStatus, type StatusStore } from "../src/lib/status.ts";
import { InMemoryContactRepository } from "./support/in-memory-contact-repository.ts";

const quietLogger = createLogger("error", () => undefined);

test("hashes passwords with a salt and verifies only the right one", async () => {
  const first = await hashPassword("correct horse battery");
  const second = await hashPassword("correct horse battery");
  assert.notEqual(first, second);
  assert.match(first, /^scrypt\$/);
  assert.equal(await verifyPassword("correct horse battery", first), true);
  assert.equal(await verifyPassword("wrong horse battery", first), false);
  assert.equal(await verifyPassword("correct horse battery", "plain-text"), false);
});

test("recognises only password hashes this app made", async () => {
  const stored = await hashPassword("correct horse battery");
  assert.equal(isPasswordHash(stored), true);
  const [, , , , salt, key] = stored.split("$");
  assert.equal(isPasswordHash(["scrypt", 1024, 8, 1, salt, key].join("$")), false);
  assert.equal(isPasswordHash(["scrypt", 16384, 8, 1, salt, key?.slice(0, 20)].join("$")), false);
  assert.equal(isPasswordHash(`${stored} `), false);
  assert.equal(isPasswordHash("correct horse battery"), false);
  assert.equal(isPasswordHash(""), false);
});

interface Order {
  id: string;
  status: RequestStatus;
}

function orderStore(order: Order): StatusStore<Order["status"], Order> {
  return {
    find: (id) => Promise.resolve(id === order.id ? { ...order } : undefined),
    updateStatus: (id, from, to) => {
      if (id !== order.id || order.status !== from) return Promise.resolve(undefined);
      order.status = to;
      return Promise.resolve({ ...order });
    },
  };
}

test("moves a request only along its workflow", async () => {
  assert.equal(canChangeStatus(requestWorkflow, "new", "in_progress"), true);
  assert.equal(canChangeStatus(requestWorkflow, "done", "new"), false);
  const store = orderStore({ id: "order-1", status: "new" });
  const moved = await changeStatus(requestWorkflow, store, {
    id: "order-1",
    to: "in_progress",
    notFound: "No order.",
  });
  assert.equal(moved.status, "in_progress");
  await assert.rejects(
    changeStatus(requestWorkflow, store, { id: "order-1", to: "new", notFound: "No order." }),
    ConflictError,
  );
  await assert.rejects(
    changeStatus(requestWorkflow, store, { id: "order-2", to: "done", notFound: "No order." }),
    NotFoundError,
  );
});

test("treats a move to the current status as done without writing", async () => {
  const order: Order = { id: "order-1", status: "done" };
  let writes = 0;
  const store: StatusStore<Order["status"], Order> = {
    find: () => Promise.resolve({ ...order }),
    updateStatus: () => {
      writes += 1;
      return Promise.resolve(undefined);
    },
  };
  const same = await changeStatus(requestWorkflow, store, {
    id: "order-1",
    to: "done",
    notFound: "No order.",
  });
  assert.equal(same.status, "done");
  assert.equal(writes, 0);
});

test("refuses a move when the record changed after it was read", async () => {
  const store: StatusStore<Order["status"], Order> = {
    find: () => Promise.resolve({ id: "order-1", status: "new" }),
    updateStatus: () => Promise.resolve(undefined),
  };
  await assert.rejects(
    changeStatus(requestWorkflow, store, {
      id: "order-1",
      to: "in_progress",
      notFound: "No order.",
    }),
    ConflictError,
  );
});

test("shows empty business details when the stored row no longer fits the schema", async () => {
  const lines: string[] = [];
  const logger = createLogger("warn", (line) => lines.push(line));
  const database = {
    query: () =>
      Promise.resolve({
        rows: [{ profile: { name: 42, phone: "0532 555 18 07" }, updated_at: new Date() }],
      }),
  } as unknown as ConstructorParameters<typeof PostgresBusinessSettingsRepository>[0];
  const repository = new PostgresBusinessSettingsRepository(database, logger);
  assert.equal(await repository.get(), undefined);
  assert.equal(lines.length, 1);
  assert.doesNotMatch(lines.join("\n"), /0532/);
});

test("seeds neutral sample messages into an empty inbox only once", async () => {
  const targets = { contact: new InMemoryContactRepository() };
  assert.equal(await seedSampleData(targets, quietLogger), true);
  const messages = await targets.contact.list(10);
  assert.equal(messages.length, 3);
  assert.deepEqual(
    messages.map((message) => message.status),
    ["new", "new", "read"],
  );
  assert.equal(await seedSampleData(targets, quietLogger), false);
  assert.equal((await targets.contact.list(10)).length, 3);
});

test("leaves an inbox with the owner's own messages alone", async () => {
  const targets = { contact: new InMemoryContactRepository() };
  await targets.contact.create({
    name: "Gerçek Müşteri",
    email: "musteri@example.com",
    phone: "",
    message: "Sipariş hakkında bilgi almak istiyorum.",
  });
  assert.equal(await seedSampleData(targets, quietLogger), false);
  assert.equal((await targets.contact.list(10)).length, 1);
});

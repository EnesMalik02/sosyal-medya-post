import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { contactMessageListSchema, contactMessageSchema } from "@app/contracts";
import {
  ADMIN_SETUP,
  getWithCookie,
  postJson,
  sendJson,
  setUpAdmin,
  withServer,
  type TestServer,
} from "./support/test-server.ts";

const MESSAGE = {
  name: "Selin Aydın",
  email: "selin.aydin@example.com",
  message: "Pazar günü için 20 kişilik pasta siparişi alıyor musunuz?",
};

function sendMessage(server: TestServer, body: unknown) {
  return postJson(`${server.url}/api/contact`, body);
}

async function inbox(server: TestServer, cookie: string) {
  const response = await getWithCookie(`${server.url}/api/admin/contact-messages`, cookie);
  assert.equal(response.status, 200);
  return contactMessageListSchema.parse(await response.json());
}

function changeStatus(server: TestServer, id: string, status: string, cookie: string) {
  return sendJson(`${server.url}/api/admin/contact-messages/${id}`, "PATCH", { status }, cookie);
}

describe("contact form and inbox", () => {
  test("stores a message and shows it in the admin inbox as new", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const response = await sendMessage(server, { ...MESSAGE, name: `  ${MESSAGE.name}  ` });
      assert.equal(response.status, 202);
      assert.deepEqual(await response.json(), { received: true });
      const [stored] = await inbox(server, await setUpAdmin(server));
      assert.equal(stored?.name, MESSAGE.name);
      assert.equal(stored?.status, "new");
      assert.equal(stored?.phone, "");
    }));

  test("accepts a phone number instead of an e-mail address", () =>
    withServer({}, async (server) => {
      const response = await sendMessage(server, {
        name: MESSAGE.name,
        phone: "0532 555 18 07",
        message: MESSAGE.message,
      });
      assert.equal(response.status, 202);
      assert.equal(server.contact.messages.length, 1);
    }));

  for (const body of [
    { ...MESSAGE, email: "", phone: "" },
    { ...MESSAGE, email: "not-an-address" },
    { ...MESSAGE, name: "A" },
    { ...MESSAGE, message: "Merhaba" },
    { ...MESSAGE, message: "a".repeat(2001) },
  ]) {
    test(`rejects ${JSON.stringify(body).slice(0, 60)}`, () =>
      withServer({}, async (server) => {
        const response = await sendMessage(server, body);
        assert.equal(response.status, 400);
        assert.equal(server.contact.messages.length, 0);
      }));
  }

  test("quietly drops a message whose hidden field a bot filled in", () =>
    withServer({}, async (server) => {
      const response = await sendMessage(server, { ...MESSAGE, website: "https://spam.example" });
      assert.equal(response.status, 202);
      assert.equal(server.contact.messages.length, 0);
    }));

  test("limits how many messages one visitor can send", () =>
    withServer({ contactLimit: 2 }, async (server) => {
      assert.equal((await sendMessage(server, MESSAGE)).status, 202);
      assert.equal((await sendMessage(server, MESSAGE)).status, 202);
      const limited = await sendMessage(server, MESSAGE);
      assert.equal(limited.status, 429);
      assert.equal(server.contact.messages.length, 2);
    }));

  test("the owner marks a message read and unread", () =>
    withServer(ADMIN_SETUP, async (server) => {
      await sendMessage(server, MESSAGE);
      const cookie = await setUpAdmin(server);
      const [message] = await inbox(server, cookie);
      assert.ok(message);
      const read = await changeStatus(server, message.id, "read", cookie);
      assert.equal(read.status, 200);
      assert.equal(contactMessageSchema.parse(await read.json()).status, "read");
      const again = await changeStatus(server, message.id, "read", cookie);
      assert.equal(again.status, 200);
      assert.equal(contactMessageSchema.parse(await again.json()).status, "read");
      const unread = await changeStatus(server, message.id, "new", cookie);
      assert.equal(contactMessageSchema.parse(await unread.json()).status, "new");
    }));

  test("refuses unknown messages, statuses and visitors", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const cookie = await setUpAdmin(server);
      const missing = "10000000-0000-4000-8000-000000000001";
      assert.equal((await changeStatus(server, missing, "read", cookie)).status, 404);
      assert.equal((await changeStatus(server, missing, "archived", cookie)).status, 400);
      assert.equal((await changeStatus(server, "1;DROP", "read", cookie)).status, 400);
      assert.equal((await changeStatus(server, missing, "read", "")).status, 401);
    }));
});

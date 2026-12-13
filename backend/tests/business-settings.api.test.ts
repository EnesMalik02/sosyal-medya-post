import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { EMPTY_BUSINESS_PROFILE, businessSettingsSchema } from "@app/contracts";
import {
  ADMIN_SETUP,
  sendJson,
  setUpAdmin,
  withServer,
  type TestServer,
} from "./support/test-server.ts";

async function readSettings(server: TestServer) {
  const response = await fetch(`${server.url}/api/settings`);
  assert.equal(response.status, 200);
  return businessSettingsSchema.parse(await response.json());
}

function saveSettings(server: TestServer, body: unknown, cookie?: string) {
  return sendJson(`${server.url}/api/admin/settings`, "PUT", body, cookie);
}

describe("business settings API", () => {
  test("answers with empty settings on an empty database", () =>
    withServer({}, async (server) => {
      assert.deepEqual(await readSettings(server), { ...EMPTY_BUSINESS_PROFILE, updatedAt: null });
    }));

  test("only an admin can change the settings", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const response = await saveSettings(server, { name: "Kuzey Çiçekçilik" });
      assert.equal(response.status, 401);
      assert.equal(server.businessSettings.settings, undefined);
    }));

  test("saves trimmed settings, fills missing fields and serves them publicly", () =>
    withServer(ADMIN_SETUP, async (server) => {
      const cookie = await setUpAdmin(server);
      const response = await saveSettings(
        server,
        {
          name: "  Kuzey Çiçekçilik ",
          phone: "+90 312 555 40 12",
          email: "Siparis@KuzeyCicek.example",
          social: { instagram: "https://instagram.com/kuzeycicek.example" },
          openingHours: [
            { opens: "09:00", closes: "18:00" },
            ...Array.from({ length: 6 }, () => ({ opens: "", closes: "" })),
          ],
        },
        cookie,
      );
      assert.equal(response.status, 200);
      const settings = await readSettings(server);
      assert.equal(settings.name, "Kuzey Çiçekçilik");
      assert.equal(settings.email, "Siparis@KuzeyCicek.example");
      assert.equal(settings.address, "");
      assert.equal(settings.social.facebook, "");
      assert.equal(settings.openingHours[0]?.opens, "09:00");
      assert.ok(settings.updatedAt);
    }));

  for (const [field, body] of [
    ["email", { email: "not-an-address" }],
    ["social.instagram", { social: { instagram: "http://instagram.com/plain-http" } }],
    ["phone", { phone: "call me" }],
    ["openingHours", { openingHours: [{ opens: "9", closes: "18:00" }] }],
    ["openingHours.0.closes", { openingHours: Array(7).fill({ opens: "09:00", closes: "" }) }],
  ] as const) {
    test(`rejects an invalid ${field}`, () =>
      withServer(ADMIN_SETUP, async (server) => {
        const cookie = await setUpAdmin(server);
        const response = await saveSettings(server, body, cookie);
        assert.equal(response.status, 400);
        const problem = (await response.json()) as { errors: { path: string }[] };
        assert.ok(problem.errors.some((error) => error.path.startsWith(field)));
      }));
  }
});

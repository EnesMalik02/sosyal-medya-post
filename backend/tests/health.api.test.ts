import assert from "node:assert/strict";
import { test } from "node:test";
import { healthSchema } from "@app/contracts";
import { DatabaseUnavailableError } from "../src/db/database.ts";
import { startTestServer } from "./support/test-server.ts";

test("health reports ready when the database answers", async () => {
  const server = await startTestServer();
  try {
    const response = await fetch(`${server.url}/api/health`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(healthSchema.parse(await response.json()).status, "ready");
  } finally {
    await server.close();
  }
});

test("health is unavailable while the database is down", async () => {
  const server = await startTestServer({
    ping: () =>
      Promise.reject(new DatabaseUnavailableError("The application database is unavailable.")),
  });
  try {
    const response = await fetch(`${server.url}/api/health`);
    assert.equal(response.status, 503);
    assert.equal(((await response.json()) as { title: string }).title, "Service Unavailable");
  } finally {
    await server.close();
  }
});

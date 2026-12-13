import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { startTestServer, type TestServer } from "./support/test-server.ts";

const INDEX_HTML = "<!doctype html><title>Built app</title>";

let directory: string;
let server: TestServer;

before(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "frontend-"));
  await mkdir(path.join(directory, "assets"));
  await writeFile(path.join(directory, "index.html"), INDEX_HTML);
  await writeFile(path.join(directory, "assets", "app-1a2b.js"), "console.log(1);");
  await writeFile(path.join(directory, "favicon.svg"), "<svg/>");
  server = await startTestServer(undefined, { frontendDirectory: directory });
});

after(async () => {
  await server.close();
  await rm(directory, { recursive: true, force: true });
});

test("serves the built page for the root and client-side routes", async () => {
  for (const route of ["/", "/notes/42"]) {
    const response = await fetch(`${server.url}${route}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-cache");
    assert.equal(await response.text(), INDEX_HTML);
  }
});

test("serves hashed assets as immutable and public files as they are", async () => {
  const asset = await fetch(`${server.url}/assets/app-1a2b.js`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("cache-control") ?? "", /immutable/);
  const icon = await fetch(`${server.url}/favicon.svg`);
  assert.equal(await icon.text(), "<svg/>");
});

test("keeps API and missing-asset errors as problem details", async () => {
  for (const route of ["/api/unknown", "/assets/missing.js"]) {
    const response = await fetch(`${server.url}${route}`);
    assert.equal(response.status, 404);
    assert.match(response.headers.get("content-type") ?? "", /problem\+json/);
  }
  const health = await fetch(`${server.url}/api/health`);
  assert.equal(health.status, 200);
});

test("does not answer writes with the page", async () => {
  const response = await fetch(`${server.url}/notes/42`, { method: "POST" });
  assert.equal(response.status, 404);
});

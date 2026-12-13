import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { PROBLEM_CONTENT_TYPE, noteListSchema, noteSchema } from "@app/contracts";
import { postJson, startTestServer, type TestServer } from "./support/test-server.ts";

describe("notes API", () => {
  let server: TestServer;
  before(async () => {
    server = await startTestServer();
  });
  after(() => server.close());

  test("creates, lists and deletes a note", async () => {
    const created = await postJson(`${server.url}/api/notes`, {
      text: "  Ship the first version  ",
    });
    assert.equal(created.status, 201);
    const note = noteSchema.parse(await created.json());
    assert.equal(note.text, "Ship the first version");

    const listed = noteListSchema.parse(await (await fetch(`${server.url}/api/notes`)).json());
    assert.deepEqual(listed[0], note);

    const removed = await fetch(`${server.url}/api/notes/${note.id}`, { method: "DELETE" });
    assert.equal(removed.status, 204);
    const again = await fetch(`${server.url}/api/notes/${note.id}`, { method: "DELETE" });
    assert.equal(again.status, 404);
  });

  for (const body of [{ text: "" }, { text: "   " }, { text: "a".repeat(501) }, { text: 5 }, {}]) {
    test(`rejects ${JSON.stringify(body).slice(0, 40)} as a problem`, async () => {
      const response = await postJson(`${server.url}/api/notes`, body);
      assert.equal(response.status, 400);
      assert.equal(response.headers.get("content-type")?.split(";")[0], PROBLEM_CONTENT_TYPE);
      const problem = (await response.json()) as { title: string; detail: string };
      assert.equal(problem.title, "Bad Request");
      assert.equal(problem.detail, "Enter a note between 1 and 500 characters.");
    });
  }

  test("rejects malformed JSON without echoing it", async () => {
    const response = await postJson(`${server.url}/api/notes`, "{not json");
    assert.equal(response.status, 400);
    assert.equal(((await response.json()) as { detail: string }).detail, "Invalid request body.");
  });

  test("refuses oversized bodies with 413", async () => {
    const response = await postJson(`${server.url}/api/notes`, { text: "a".repeat(9000) });
    assert.equal(response.status, 413);
    assert.equal(
      ((await response.json()) as { detail: string }).detail,
      "Request body is too large.",
    );
  });

  test("rejects an identifier that is not a UUID", async () => {
    const response = await fetch(`${server.url}/api/notes/1;DROP`, { method: "DELETE" });
    assert.equal(response.status, 400);
  });

  test("answers unknown API routes with a problem, never HTML", async () => {
    const response = await fetch(`${server.url}/api/missing`);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("content-type")?.split(";")[0], PROBLEM_CONTENT_TYPE);
  });
});

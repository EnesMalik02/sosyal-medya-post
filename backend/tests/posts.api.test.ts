import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
  PROBLEM_CONTENT_TYPE,
  memberSessionSchema,
  postListSchema,
  postSchema,
} from "@app/contracts";
import {
  cookieNamed,
  getWithCookie,
  postJson,
  startTestServer,
  type TestServer,
} from "./support/test-server.ts";

const PASSWORD = "throwaway-pass-1";

async function register(server: TestServer, username: string): Promise<string> {
  const response = await postJson(`${server.url}/api/members/register`, {
    username,
    password: PASSWORD,
  });
  assert.equal(response.status, 201);
  return cookieNamed(response, "member_session");
}

function deleteWithCookie(url: string, cookie?: string): Promise<Response> {
  return fetch(url, { method: "DELETE", headers: cookie ? { Cookie: cookie } : {} });
}

const MANY_ACCOUNTS = { signInLimit: 1000 };

describe("posts API", () => {
  let server: TestServer;
  before(async () => {
    server = await startTestServer(undefined, MANY_ACCOUNTS);
  });
  after(() => server.close());

  test("a member shares a post that everyone sees, and deletes it", async () => {
    const cookie = await register(server, "Ayse_01");
    const created = await postJson(
      `${server.url}/api/posts`,
      { text: "  Merhaba dünya  " },
      cookie,
    );
    assert.equal(created.status, 201);
    const post = postSchema.parse(await created.json());
    assert.equal(post.text, "Merhaba dünya");
    assert.equal(post.author.username, "ayse_01");

    const feed = postListSchema.parse(await (await fetch(`${server.url}/api/posts`)).json());
    assert.deepEqual(feed[0], post);

    const removed = await deleteWithCookie(`${server.url}/api/posts/${post.id}`, cookie);
    assert.equal(removed.status, 204);
    const after = postListSchema.parse(await (await fetch(`${server.url}/api/posts`)).json());
    assert.equal(
      after.some((item) => item.id === post.id),
      false,
    );
    const again = await deleteWithCookie(`${server.url}/api/posts/${post.id}`, cookie);
    assert.equal(again.status, 404);
  });

  test("shows every member's posts together, newest first", async () => {
    const first = await register(server, "deniz");
    const second = await register(server, "ece");
    await postJson(`${server.url}/api/posts`, { text: "Birinci" }, first);
    await postJson(`${server.url}/api/posts`, { text: "İkinci" }, second);
    const feed = postListSchema.parse(await (await fetch(`${server.url}/api/posts`)).json());
    assert.deepEqual(
      feed.slice(0, 2).map((item) => [item.author.username, item.text]),
      [
        ["ece", "İkinci"],
        ["deniz", "Birinci"],
      ],
    );
  });

  test("keeps a post safe from everyone but its author", async () => {
    const owner = await register(server, "sahip");
    const other = await register(server, "baskasi");
    const created = await postJson(`${server.url}/api/posts`, { text: "Benim yazım" }, owner);
    const post = postSchema.parse(await created.json());

    const byOther = await deleteWithCookie(`${server.url}/api/posts/${post.id}`, other);
    assert.equal(byOther.status, 403);
    const anonymous = await deleteWithCookie(`${server.url}/api/posts/${post.id}`);
    assert.equal(anonymous.status, 401);
    assert.equal(
      server.posts.posts.some((item) => item.id === post.id),
      true,
    );
  });

  test("asks for a sign-in before posting", async () => {
    const response = await postJson(`${server.url}/api/posts`, { text: "Gizli giriş" });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("content-type")?.split(";")[0], PROBLEM_CONTENT_TYPE);
  });

  for (const body of [{ text: "" }, { text: "   " }, { text: "a".repeat(281) }, { text: 5 }, {}]) {
    test(`rejects ${JSON.stringify(body).slice(0, 30)} as a problem`, async () => {
      const cookie = await register(server, `yazar${String(Math.random()).slice(2, 8)}`);
      const response = await postJson(`${server.url}/api/posts`, body, cookie);
      assert.equal(response.status, 400);
      const problem = (await response.json()) as { detail: string };
      assert.equal(problem.detail, "Yazın 1 ile 280 karakter arasında olmalı.");
    });
  }

  test("rejects a post identifier that is not a UUID", async () => {
    const cookie = await register(server, "kimlik");
    const response = await deleteWithCookie(`${server.url}/api/posts/1;DROP`, cookie);
    assert.equal(response.status, 400);
  });
});

describe("members API", () => {
  let server: TestServer;
  before(async () => {
    server = await startTestServer();
  });
  after(() => server.close());

  test("registers, signs out and signs back in with the chosen password", async () => {
    const cookie = await register(server, "mert");
    const session = memberSessionSchema.parse(
      await (await getWithCookie(`${server.url}/api/members/session`, cookie)).json(),
    );
    assert.equal(session.member?.username, "mert");
    assert.equal(server.members.accounts[0]?.passwordHash.includes(PASSWORD), false);

    await postJson(`${server.url}/api/members/sign-out`, {}, cookie);
    const afterSignOut = memberSessionSchema.parse(
      await (await getWithCookie(`${server.url}/api/members/session`, cookie)).json(),
    );
    assert.equal(afterSignOut.member, null);

    const back = await postJson(`${server.url}/api/members/sign-in`, {
      username: "MERT",
      password: PASSWORD,
    });
    assert.equal(back.status, 200);
  });

  test("refuses a taken username and a wrong password", async () => {
    await register(server, "zeynep");
    const taken = await postJson(`${server.url}/api/members/register`, {
      username: "zeynep",
      password: "baska-bir-sifre",
    });
    assert.equal(taken.status, 409);
    const wrong = await postJson(`${server.url}/api/members/sign-in`, {
      username: "zeynep",
      password: "yanlis-sifre-1",
    });
    assert.equal(wrong.status, 401);
    const unknown = await postJson(`${server.url}/api/members/sign-in`, {
      username: "kimse",
      password: PASSWORD,
    });
    assert.equal(unknown.status, 401);
  });

  for (const body of [
    { username: "ab", password: PASSWORD },
    { username: "çok güzel", password: PASSWORD },
    { username: "geçerli", password: "kisa" },
    { username: "a".repeat(21), password: PASSWORD },
  ]) {
    test(`rejects ${JSON.stringify(body).slice(0, 36)}`, async () => {
      const response = await postJson(`${server.url}/api/members/register`, body);
      assert.equal(response.status, 400);
    });
  }
});

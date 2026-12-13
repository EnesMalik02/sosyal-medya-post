import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { main, parseArgs, UsageError } from "../lib/cli.mjs";
import { INSTALLED_MARKER } from "../lib/deps.mjs";
import { catalogFiles, HARNESS_DIR, tempProject } from "./helpers.mjs";

function run(argv, cwd) {
  const out = [];
  const err = [];
  return main(argv, { out: (s) => out.push(s), err: (s) => err.push(s) }, cwd).then((code) => ({
    code,
    out: out.join(""),
    err: err.join(""),
  }));
}

test("parses flags and values", () => {
  assert.deepEqual(
    parseArgs(["--from", "x", "--accept-breaking"], { from: "value", "accept-breaking": "flag" }),
    {
      options: { from: "x", "accept-breaking": true },
      rest: [],
    },
  );
  assert.throws(() => parseArgs(["--nope"], {}), UsageError);
  assert.throws(() => parseArgs(["--from"], { from: "value" }), /needs a value/);
});

test("usage errors exit 2, problems exit 1, success exits 0", async (t) => {
  const p = tempProject(t, catalogFiles());
  assert.equal((await run([], p.root)).code, 2);
  assert.equal((await run(["help"], p.root)).code, 0);
  assert.equal((await run(["nope"], p.root)).code, 2);
  assert.equal((await run(["validate", "--nope"], p.root)).code, 2);
  const ok = await run(["validate"], p.root);
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /no problems/);
  p.write(".komuta/harness/catalog/roles/bad.md", "---\nid: bad\n---\n");
  const bad = await run(["validate", "--json"], p.root);
  assert.equal(bad.code, 1);
  assert.ok(JSON.parse(bad.out).problems.length > 0);
});

test("check fails on drift and passes after sync", async (t) => {
  const p = tempProject(t, {
    ".komuta/harness/adapters/demo/adapter.mjs":
      'export default { id: "demo", outputs: () => [{ path: "x.toml", source: ".komuta/a", content: "a = 1\\n" }] };\n',
  });
  assert.equal((await run(["check"], p.root)).code, 1);
  assert.equal((await run(["sync"], p.root)).code, 0);
  assert.equal((await run(["check"], p.root)).code, 0);
});

test("commands work from a subdirectory and fail outside a project", async (t) => {
  const p = tempProject(t, catalogFiles());
  p.write("backend/src/a.ts", "");
  assert.equal((await run(["validate"], p.path("backend/src"))).code, 0);
  const outside = await run(["validate"], "/");
  assert.equal(outside.code, 1);
  assert.match(outside.err, /no \.komuta\/harness\/VERSION found/);
});

test("the bin script runs the CLI", () => {
  const result = spawnSync(process.execPath, [`${HARNESS_DIR}/bin/komuta-agents`, "help"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /usage: komuta-agents/);
});

test("deps reports installed dependencies and refuses a missing install", async (t) => {
  const project = tempProject(t);
  const missing = await run(["deps", "--wait", "0"], project.root);
  assert.equal(missing.code, 1);
  assert.match(missing.err, /node_modules is not installed|workspace setup has not finished/);
  project.write(INSTALLED_MARKER, "{}\n");
  const ok = await run(["deps", "--wait", "0"], project.root);
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /dependencies are installed/);
});

test("deps rejects a wait that is not a whole number of seconds", async (t) => {
  const project = tempProject(t);
  for (const wait of ["-1", "1.5", "soon", "", "1e2"])
    assert.equal((await run(["deps", "--wait", wait], project.root)).code, 2);
  assert.equal((await run(["deps", "extra"], project.root)).code, 2);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { main } from "../lib/cli.mjs";
import { TEAM_USAGE } from "../lib/team-cli.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const README = readFileSync(join(HERE, "..", "README.md"), "utf8");
const SCRIPTS = JSON.parse(
  readFileSync(join(HERE, "..", "..", "..", "package.json"), "utf8"),
).scripts;

async function usage() {
  let text = "";
  await main(["help"], { out: (s) => (text += s), err: () => {} });
  return text;
}

function helpEntries(text) {
  const entries = new Map();
  for (const line of text.split("\n")) {
    if (!/^ {2}[a-z]/.test(line)) continue;
    const head = line.slice(2).split(/\s{2,}/)[0];
    const options = head.match(/--[a-z][a-z-]*/g) ?? [];
    for (const segment of head.split(" | ")) {
      const name = /^([a-z][a-z-]*)/.exec(segment)?.[1];
      if (name) entries.set(name, new Set([...(entries.get(name) ?? []), ...options]));
    }
  }
  return entries;
}

function calls(prefix) {
  const re = new RegExp(`${prefix} ([a-z][a-z-]*)([^\`\\n|]*)`, "g");
  return [...README.matchAll(re)].map((m) => ({ name: m[1], rest: m[2], text: m[0] }));
}

test("help entries are read per command", async () => {
  const entries = helpEntries(await usage());
  assert.ok(entries.has("unpark") && entries.has("diff") && !entries.has("stage"));
  assert.ok(entries.get("guard").has("--message") && !entries.get("merge").has("--message"));
  assert.ok(!entries.has("replace") && !entries.has("stage"));
  assert.ok(!helpEntries(TEAM_USAGE).has("write"));
});

test("every command and option the guide names is in that command's help", async () => {
  const top = helpEntries(await usage());
  const team = helpEntries(TEAM_USAGE);
  const found = [
    ...calls("komuta-agents").map((c) => ({ ...c, help: top })),
    ...calls("npm run team --").map((c) => ({ ...c, help: team })),
  ];
  assert.ok(found.length > 10);
  for (const call of found) {
    let { name, rest, help } = call;
    if (help === top && name === "team") {
      const sub = /^ ([a-z][a-z-]*)(.*)$/.exec(rest);
      if (!sub) continue;
      [, name, rest] = sub;
      help = team;
    }
    assert.ok(help.has(name), `"${call.text}": ${name} is not a command`);
    for (const option of rest.match(/--[a-z][a-z-]*/g) ?? [])
      assert.ok(help.get(name).has(option), `"${call.text}": ${option} is not a ${name} option`);
  }
});

test("every npm script the guide names is in package.json", () => {
  const names = [...README.matchAll(/npm run ([^\s`,;)]+)/g)].map((m) => m[1].replace(/\.$/, ""));
  assert.ok(names.length > 3);
  for (const name of names) assert.ok(name in SCRIPTS, `npm run ${name} is not a script`);
});

import assert from "node:assert/strict";
import { existsSync, symlinkSync } from "node:fs";
import { test } from "node:test";
import { check, MANIFEST, sync, withHeader } from "../lib/sync.mjs";
import { sha256 } from "../lib/text.mjs";
import { tempProject } from "./helpers.mjs";

const adapter = (body) => `export default { id: "demo", outputs: (ctx) => ${body} };\n`;

const DEMO = adapter(`[
  ...ctx.roles.map((role) => ({ path: \`.demo/agents/\${role.data.id}.md\`, source: role.file, content: \`---\\nname: \${role.data.id}\\n---\\n\\n\${role.body.trim()}\\n\` })),
  { path: ".demo/config.toml", source: ".komuta/harness/models.yaml", content: "model = \\"x\\"\\n" },
  { path: ".demo/settings.json", source: ".komuta/harness/policies/base.yaml", content: "{}\\n" },
  { path: "AGENTS.md", block: "agent-team", source: ".komuta/harness/catalog/roles", content: "## Agent team\\n\\nRead .komuta/team/team.yaml.\\n" },
]`);

function project(t, files = {}) {
  return tempProject(t, {
    ".komuta/harness/adapters/demo/adapter.mjs": DEMO,
    ".komuta/harness/catalog/roles/dev.md": "---\nid: dev\n---\n\n# Dev\n\nBuilds things.\n",
    "AGENTS.md": "# Project rules\n\nKeep tests green.\n",
    ...files,
  });
}

test("headers follow the file format", () => {
  assert.equal(
    withHeader("a = 1\n", ".komuta/x", "hash"),
    "# GENERATED — kaynak: .komuta/x; elle düzenlemeyin\na = 1\n",
  );
  assert.equal(
    withHeader("#!/bin/sh\necho\n", ".komuta/x", "hash"),
    "#!/bin/sh\n# GENERATED — kaynak: .komuta/x; elle düzenlemeyin\necho\n",
  );
  assert.equal(
    withHeader("---\nname: a\n---\n\nBody\n", ".komuta/x", "markdown"),
    "---\nname: a\n---\n<!-- GENERATED — kaynak: .komuta/x; elle düzenlemeyin -->\n\nBody\n",
  );
  assert.equal(withHeader("{}\n", ".komuta/x", "none"), "{}\n");
});

test("sync writes every output with a header, a manifest and an AGENTS.md block", async (t) => {
  const p = project(t);
  await sync(p);
  assert.match(
    p.read(".demo/agents/dev.md"),
    /^---\nname: dev\n---\n<!-- GENERATED — kaynak: \.komuta\/harness\/catalog\/roles\/dev\.md; elle düzenlemeyin -->/,
  );
  assert.match(
    p.read(".demo/config.toml"),
    /^# GENERATED — kaynak: \.komuta\/harness\/models\.yaml/,
  );
  assert.equal(p.read(".demo/settings.json"), "{}\n");
  const agents = p.read("AGENTS.md");
  assert.ok(
    agents.startsWith(
      "# Project rules\n\nKeep tests green.\n\n<!-- komuta-agents:begin agent-team -->\n",
    ),
  );
  assert.ok(agents.endsWith("<!-- komuta-agents:end -->\n"));
  const manifest = p.json(MANIFEST);
  assert.equal(manifest.harness, "0.1.0");
  assert.deepEqual(Object.keys(manifest.files), [
    ".demo/agents/dev.md",
    ".demo/config.toml",
    ".demo/settings.json",
    "AGENTS.md#agent-team",
  ]);
  assert.deepEqual(await check(p), []);
});

test("sync is idempotent", async (t) => {
  const p = project(t);
  await sync(p);
  assert.deepEqual(await sync(p), []);
});

test("check reports hand edits, source changes and missing files", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(".demo/config.toml", "# edited\n");
  p.write(".komuta/harness/catalog/roles/dev.md", "---\nid: dev\n---\n\nChanged.\n");
  p.remove(".demo/settings.json");
  const drift = Object.fromEntries((await check(p)).map((d) => [d.path, d.problem]));
  assert.equal(drift[".demo/config.toml"], "edited by hand");
  assert.equal(drift[".demo/agents/dev.md"], "out of date");
  assert.equal(drift[".demo/settings.json"], "missing");
});

test("sync refuses to overwrite hand edits unless forced", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(".demo/config.toml", "# edited\n");
  await assert.rejects(sync(p), /\.demo\/config\.toml was edited by hand/);
  await sync(p, { force: true });
  assert.match(p.read(".demo/config.toml"), /^# GENERATED/);
});

test("sync refuses to take over a file it did not write unless adopting", async (t) => {
  const p = project(t, { ".demo/config.toml": "mine\n" });
  await assert.rejects(sync(p), /\.demo\/config\.toml exists and was not generated/);
  await sync(p, { adopt: true });
  assert.deepEqual(await check(p), []);
});

test("outputs that disappear are removed, empty directories too", async (t) => {
  const p = project(t);
  await sync(p);
  p.remove(".komuta/harness/catalog/roles/dev.md");
  const changed = await sync(p);
  assert.ok(changed.some((c) => c.path === ".demo/agents/dev.md" && c.action === "remove"));
  assert.equal(existsSync(p.path(".demo/agents")), false);
  assert.deepEqual(await check(p), []);
});

test("a removed block leaves the rest of AGENTS.md untouched", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(".komuta/harness/adapters/demo/adapter.mjs", adapter("[]"));
  await sync(p);
  assert.equal(p.read("AGENTS.md"), "# Project rules\n\nKeep tests green.\n");
  assert.equal(existsSync(p.path(".demo/agents")), false);
  assert.equal(existsSync(p.path(".demo/config.toml")), false);
  assert.ok(existsSync(p.path(".demo/settings.json")), "a file without a header is never deleted");
});

test("stale hand-edited files are not deleted", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(".demo/config.toml", `${p.read(".demo/config.toml")}mine = true\n`);
  p.write(".komuta/harness/adapters/demo/adapter.mjs", adapter("[]"));
  assert.deepEqual(
    (await check(p)).find((d) => d.path === ".demo/config.toml"),
    { path: ".demo/config.toml", problem: "stale" },
  );
  await assert.rejects(sync(p), /no longer generated but was edited by hand/);
});

const out = (path, extra = "") =>
  `{ path: ${JSON.stringify(path)}, source: ".komuta/a", content: ""${extra} }`;

test("adapters cannot write outside the project, into sources or twice", async (t) => {
  const unsafe = /must be a plain relative path outside \.komuta\/ and \.git\//;
  for (const [body, error] of [
    [`[${out("../x")}]`, unsafe],
    [`[${out(".komuta/harness/x.md")}]`, unsafe],
    [`[${out("./.komuta/CONTEXT.md")}]`, unsafe],
    [`[${out(".KOMUTA/x.md")}]`, unsafe],
    [`[${out(".git/hooks/pre-commit")}]`, unsafe],
    [`[${out(".git")}]`, unsafe],
    [`[${out("a//b.md")}]`, unsafe],
    [`[${out("x.md#y")}]`, unsafe],
    [`[${out("AGENTS.md")}]`, /may only receive a block/],
    [
      '[{ path: "x.md", source: "src/a", content: "" }]',
      /needs a plain source path under \.komuta/,
    ],
    [
      '[{ path: "x.md", source: ".komuta/a\\nevil = 1", content: "" }]',
      /needs a plain source path/,
    ],
    [
      `[${out("AGENTS.md", ', block: "a", content: "x\\n<!-- komuta-agents:end -->\\n"')}]`,
      /contains a block marker/,
    ],
    [`[${out("x.md")}, ${out("x.md")}]`, /produced by both demo and demo/],
    [`[${out("x.md", ', block: "a"')}, ${out("x.md")}]`, /both a whole file and a block/],
    [`[${out("x.md")}, ${out("x.md", ', block: "a"')}]`, /both a whole file and a block/],
  ]) {
    const p = project(t, { ".komuta/harness/adapters/demo/adapter.mjs": adapter(body) });
    await assert.rejects(sync(p), error, body);
  }
});

test("adapters cannot write through a symlink that leaves the project", async (t) => {
  const outside = tempProject(t);
  const p = project(t, {
    ".komuta/harness/adapters/demo/adapter.mjs": adapter(`[${out(".demo/x.md")}]`),
  });
  symlinkSync(outside.root, p.path(".demo"));
  await assert.rejects(sync(p), /resolves outside the project/);
  assert.equal(existsSync(outside.path("x.md")), false);
});

test("adapters get a read-only project", async (t) => {
  const p = project(t, {
    ".komuta/harness/adapters/demo/adapter.mjs":
      'export default { id: "demo", outputs: (ctx) => { ctx.project.write("x.md", ""); return []; } };\n',
  });
  await assert.rejects(sync(p), /write is not a function/);
});

test("an unsafe manifest entry stops sync and check before anything is removed", async (t) => {
  const outside = tempProject(t, { "victim.txt": "keep\n" });
  const p = project(t);
  await sync(p);
  const manifest = JSON.parse(p.read(MANIFEST));
  manifest.files[`../${outside.root.split("/").pop()}/victim.txt`] = {
    source: ".komuta/a",
    sha256: "0".repeat(64),
  };
  p.write(MANIFEST, JSON.stringify(manifest));
  await assert.rejects(sync(p, { force: true }), /unsafe entry/);
  await assert.rejects(check(p), /unsafe entry/);
  assert.equal(outside.read("victim.txt"), "keep\n");
});

test("force never deletes a file whose content the manifest did not record", async (t) => {
  const p = project(t, { "backend/src/app.ts": "export {};\n" });
  await sync(p);
  const manifest = JSON.parse(p.read(MANIFEST));
  manifest.files["backend/src/app.ts"] = { source: ".komuta/a", sha256: "0".repeat(64) };
  p.write(MANIFEST, JSON.stringify(manifest));
  const changed = await sync(p, { force: true });
  assert.equal(p.read("backend/src/app.ts"), "export {};\n");
  assert.ok(changed.some((c) => c.path === "backend/src/app.ts" && c.action === "keep"));
  assert.equal(JSON.parse(p.read(MANIFEST)).files["backend/src/app.ts"], undefined);
});

test("a block marker quoted inside prose is not a block", async (t) => {
  const prose = "# Rules\n\nSee `<!-- komuta-agents:begin agent-team -->` in docs.\n\nKeep this.\n";
  const p = project(t, { "AGENTS.md": prose });
  await sync(p);
  const text = p.read("AGENTS.md");
  assert.ok(text.startsWith(prose.trimEnd()));
  await sync(p, { force: true });
  assert.equal(p.read("AGENTS.md"), text);
  assert.equal(text.split("<!-- komuta-agents:end -->").length, 2);
});

test("adapter ids must match their directory", async (t) => {
  const p = project(t, {
    ".komuta/harness/adapters/other/adapter.mjs":
      'export default { id: "wrong", outputs: () => [] };\n',
  });
  await assert.rejects(sync(p), /id must be "other"/);
});

test("the manifest is part of the drift check", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(MANIFEST, "{}\n");
  assert.ok((await check(p)).some((d) => d.path === MANIFEST));
});

test("a manifest entry cannot make sync delete a hand-written file", async (t) => {
  const p = project(t, { "notes.md": "mine\n" });
  await sync(p);
  const manifest = JSON.parse(p.read(MANIFEST));
  manifest.files["notes.md"] = { source: ".komuta/a", sha256: sha256("mine\n") };
  p.write(MANIFEST, JSON.stringify(manifest));
  const changed = await sync(p);
  assert.equal(p.read("notes.md"), "mine\n");
  assert.ok(changed.some((c) => c.path === "notes.md" && c.action === "keep"));
  manifest.files["AGENTS.md"] = { source: ".komuta/a", sha256: sha256(p.read("AGENTS.md")) };
  p.write(MANIFEST, JSON.stringify(manifest));
  await assert.rejects(sync(p), /unsafe entry "AGENTS\.md"/);
});

test("a symlink inside the project cannot redirect output into sources", async (t) => {
  const p = project(t, { ".komuta/harness/skills/x/SKILL.md": "source\n" });
  p.write(".komuta/harness/adapters/demo/adapter.mjs", adapter(`[${out("out/SKILL.md")}]`));
  symlinkSync(p.path(".komuta/harness/skills/x"), p.path("out"));
  await assert.rejects(sync(p), /resolves outside the project/);
  assert.equal(p.read(".komuta/harness/skills/x/SKILL.md"), "source\n");
});

test("blocks are found in CRLF files and a duplicate block is an error", async (t) => {
  const p = project(t);
  await sync(p);
  p.write("AGENTS.md", p.read("AGENTS.md").replace(/\n/g, "\r\n"));
  await sync(p);
  assert.equal(p.read("AGENTS.md").split("komuta-agents:begin agent-team").length, 2);
  const block = p
    .read("AGENTS.md")
    .match(/<!-- komuta-agents:begin[\s\S]*?komuta-agents:end -->/)[0];
  p.write("AGENTS.md", `${p.read("AGENTS.md")}\n${block}\n`);
  await assert.rejects(check(p), /appears twice/);
});

test("a CRLF AGENTS.md keeps CRLF when its block is rewritten", async (t) => {
  const p = project(t);
  await sync(p);
  p.write("AGENTS.md", p.read("AGENTS.md").replace(/\n/g, "\r\n"));
  p.write(
    ".komuta/harness/adapters/demo/adapter.mjs",
    DEMO.replace("Read .komuta", "Now read .komuta"),
  );
  await sync(p);
  const text = p.read("AGENTS.md");
  assert.match(text, /Now read/);
  assert.equal(text.replace(/\r\n/g, "").includes("\n"), false, "mixed line endings");
  assert.deepEqual(await check(p), []);
});

test("a second begin marker before the end marker is an error", async (t) => {
  const p = project(t);
  await sync(p);
  p.write(
    "AGENTS.md",
    p
      .read("AGENTS.md")
      .replace("## Agent team", "<!-- komuta-agents:begin agent-team -->\n## Agent team"),
  );
  await assert.rejects(check(p), /appears twice/);
});

test("a stale file is deleted only when its header is at the top", async (t) => {
  const p = project(t);
  await sync(p);
  const generated = p.read(".demo/config.toml");
  const moved = `mine = true\n${generated}`;
  p.write(".demo/config.toml", moved);
  const manifest = p.json(MANIFEST);
  manifest.files[".demo/config.toml"].sha256 = sha256(moved);
  p.write(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  p.write(".komuta/harness/adapters/demo/adapter.mjs", adapter("[]"));
  const changes = await sync(p);
  assert.ok(changes.some((c) => c.path === ".demo/config.toml" && c.action === "keep"));
  assert.equal(p.read(".demo/config.toml"), moved);
});

test("headers in HTML and CSS use their own comment syntax", () => {
  assert.equal(
    withHeader("<!doctype html>\n<p></p>\n", ".komuta/x", "html"),
    "<!doctype html>\n<!-- GENERATED — kaynak: .komuta/x; elle düzenlemeyin -->\n<p></p>\n",
  );
  assert.equal(
    withHeader("p {}\n", ".komuta/x", "block"),
    "/* GENERATED — kaynak: .komuta/x; elle düzenlemeyin */\np {}\n",
  );
});

test("removing a block from a CRLF AGENTS.md keeps CRLF", async (t) => {
  const p = project(t);
  await sync(p);
  p.write("AGENTS.md", p.read("AGENTS.md").replace(/\n/g, "\r\n"));
  p.write(".komuta/harness/adapters/demo/adapter.mjs", adapter("[]"));
  await sync(p);
  const text = p.read("AGENTS.md");
  assert.equal(text, "# Project rules\r\n\r\nKeep tests green.\r\n");
});

test("an HTML header goes below a CRLF doctype", () => {
  assert.equal(
    withHeader("<!doctype html>\r\n<p></p>\r\n", ".komuta/x", "html"),
    "<!doctype html>\r\n<!-- GENERATED — kaynak: .komuta/x; elle düzenlemeyin -->\r\n<p></p>\r\n",
  );
});

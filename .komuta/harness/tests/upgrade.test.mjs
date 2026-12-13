import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { applyUpgrade, compareVersions, planUpgrade } from "../lib/upgrade.mjs";
import { tempProject } from "./helpers.mjs";

function source(t, version, files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "komuta-src-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "VERSION"), `${version}\n`);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

test("versions compare numerically", () => {
  assert.equal(compareVersions("0.10.0", "0.9.9"), 1);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
  assert.equal(compareVersions("1.0.0", "1.0.1"), -1);
  assert.throws(() => compareVersions("1.0", "1.0.0"), /MAJOR\.MINOR\.PATCH/);
});

test("an older or equal source changes nothing", (t) => {
  const p = tempProject(t);
  const plan = planUpgrade(p, source(t, "0.1.0"));
  assert.equal(plan.newer, false);
  assert.equal(applyUpgrade(p, plan), false);
});

test("migration notes in range are listed in order; breaking ones need consent", (t) => {
  const p = tempProject(t, {
    ".komuta/team/team.yaml": "keep: me\n",
    ".komuta/team/generated.json": "{}\n",
  });
  const dir = source(t, "0.3.0", {
    "migrations/0.1.0.md": "---\nbreaking: true\n---\nold\n",
    "migrations/0.2.0.md": "---\nbreaking: false\n---\nminor note\n",
    "migrations/0.3.0.md": "---\nbreaking: true\n---\nrename\n",
    "lib/new.mjs": "export {};\n",
  });
  const plan = planUpgrade(p, dir);
  assert.deepEqual(
    plan.migrations.map((m) => [m.version, m.breaking]),
    [
      ["0.2.0", false],
      ["0.3.0", true],
    ],
  );
  assert.throws(() => applyUpgrade(p, plan), /breaking changes in 0\.3\.0/);
  assert.equal(applyUpgrade(p, plan, { acceptBreaking: true }), true);
  assert.equal(p.version, "0.3.0");
  assert.ok(p.exists(".komuta/harness/lib/new.mjs"));
  assert.equal(p.exists(".komuta/harness/schemas"), false);
  assert.equal(p.read(".komuta/team/team.yaml"), "keep: me\n");
  assert.equal(p.read(".komuta/team/generated.json"), "{}\n");
});

test("the project's own harness is not a valid source", (t) => {
  const p = tempProject(t);
  assert.throws(() => planUpgrade(p, p.path(".komuta/harness")), /overlaps/);
  assert.throws(() => planUpgrade(p, p.path("nowhere")), /has no VERSION/);
});

test("a source inside the project's own harness is rejected before anything is removed", (t) => {
  const p = tempProject(t, { ".komuta/harness/nested/VERSION": "9.0.0\n" });
  assert.throws(() => planUpgrade(p, p.path(".komuta/harness/nested")), /overlaps/);
  assert.ok(p.exists(".komuta/harness/schemas"));
});

test("a failed copy leaves the old harness in place", (t) => {
  const p = tempProject(t);
  const dir = source(t, "0.2.0", { "lib/a.mjs": "export {};\n" });
  const plan = planUpgrade(p, dir);
  writeFileSync(join(dir, "VERSION"), "0.3.0\n");
  assert.throws(() => applyUpgrade(p, plan), /expected VERSION/);
  assert.equal(p.version, "0.1.0");
  assert.ok(p.exists(".komuta/harness/schemas"));
  assert.equal(p.exists(".komuta/harness.previous"), false);
});

test("a failed copy leaves no staging directory behind", (t) => {
  const p = tempProject(t);
  const dir = source(t, "0.2.0");
  const plan = planUpgrade(p, dir);
  writeFileSync(join(dir, "VERSION"), "0.3.0\n");
  assert.throws(() => applyUpgrade(p, plan));
  assert.equal(p.exists(".komuta/harness.upgrade"), false);
});

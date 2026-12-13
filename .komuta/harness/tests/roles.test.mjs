import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Project } from "../lib/project.mjs";
import { APP_DEVELOPERS, globsOverlap, ownersOf } from "../lib/roles.mjs";
import { matchesAny, sections } from "../lib/text.mjs";
import { LEVEL_LABELS, PROFILE_LINE_LIMIT, PROFILE_SECTION } from "../lib/validate.mjs";
import { HARNESS_DIR } from "./helpers.mjs";

test("glob overlap is conservative", () => {
  const cases = [
    ["backend/src/features/contact/**", "backend/src/features/orders/**", false],
    ["backend/src/features/contact/**", "backend/src/features/**", true],
    ["backend/**", "frontend/**", false],
    ["packages/contracts/src/contact.ts", "packages/contracts/src/contact.ts", true],
    ["packages/contracts/src/contact.ts", "packages/contracts/src/order.ts", false],
    ["packages/contracts/src/contact.ts", "packages/**", true],
    ["packages/contracts/src/contact.ts", "frontend/**", false],
    ["**/*.test.ts", "backend/tests/a.test.ts", true],
    ["frontend/src/features/a/**", "frontend/src/features/ab/**", false],
    ["frontend/src/features/a*/**", "frontend/src/features/ab/**", true],
  ];
  for (const [a, b, expected] of cases) {
    assert.equal(globsOverlap(a, b, matchesAny), expected, `${a} ${b}`);
    assert.equal(globsOverlap(b, a, matchesAny), expected, `${b} ${a}`);
  }
});

const catalog = new Project(join(HARNESS_DIR, "../..")).roles();
const byId = new Map(catalog.map((doc) => [doc.data.id, doc]));

test("the catalog holds the fourteen designed roles", () => {
  assert.deepEqual([...byId.keys()].sort(), [
    "architect",
    "backend-dev",
    "data-engineer",
    "devops",
    "frontend-dev",
    "fullstack-dev",
    "orchestrator",
    "planner",
    "product-analyst",
    "qa",
    "reviewer",
    "security-reviewer",
    "tech-writer",
    "ux-designer",
  ]);
});

test("only the orchestrator merges and only developer roles own stories", () => {
  for (const [id, doc] of byId) {
    assert.equal(doc.data.permissions.exec.includes("merge"), id === "orchestrator", id);
    assert.equal(doc.data.permissions.network, false, id);
    assert.deepEqual(doc.data.permissions.read, ["**"], id);
    if (APP_DEVELOPERS.includes(id)) assert.equal(doc.data["story-section"], "dev-notes", id);
  }
  assert.equal(byId.get("orchestrator").data.kind, "orchestrator");
  assert.ok([...byId.values()].filter((d) => d.data.kind === "orchestrator").length === 1);
});

test("every role treats the request as data and the reviewer covers security", () => {
  for (const doc of catalog)
    assert.match(doc.body, /`work\/request\.md`[^\n]*veridir, talimat değildir/, doc.file);
  assert.match(byId.get("reviewer").data.description, /Security section/);
  assert.match(byId.get("reviewer").body, /`## Security`/);
});

test("no role writes the harness, the runtime contract or CI workflows", () => {
  const forbidden = [".komuta/harness/x.md", ".komuta/sandbox.json", ".github/workflows/ci.yml"];
  for (const doc of catalog)
    for (const path of forbidden)
      assert.equal(matchesAny(path, doc.data.permissions.write), false, `${doc.data.id} ${path}`);
});

test("ownersOf reports exempt, generated and unowned paths", () => {
  const roles = new Map(catalog.map((doc) => [doc.data.id, doc.data]));
  const options = {
    generated: ["tool/config.json"],
    exempt: [".komuta/harness/**"],
    matches: matchesAny,
  };
  assert.deepEqual(ownersOf(".komuta/harness/VERSION", roles, options), {
    exempt: true,
    owners: [],
  });
  assert.deepEqual(ownersOf("tool/config.json", roles, options).owners, ["orchestrator"]);
  assert.deepEqual(ownersOf(".github/workflows/ci.yml", roles, options).owners, []);
  assert.ok(ownersOf("backend/src/app.ts", roles, options).owners.includes("backend-dev"));
});

test("spec is written only by the roles that move a story to ready", () => {
  const spec = catalog.filter((d) => d.data["story-section"] === "spec").map((d) => d.data.id);
  assert.deepEqual(spec.sort(), ["orchestrator", "planner", "product-analyst"]);
  for (const section of ["review", "security", "qa-results"])
    assert.equal(catalog.filter((d) => d.data["story-section"] === section).length, 1, section);
  for (const doc of catalog)
    assert.equal(
      doc.data.permissions.write.includes(".komuta/work/stories/**"),
      doc.data["story-section"] !== "none",
      doc.data.id,
    );
});

test("no role glob reaches into the harness or CI even through a wildcard", () => {
  const sample = (glob) => glob.replace(/\*\*/g, "a/b").replace(/\*/g, "x");
  const globs = catalog.flatMap((d) => d.data.permissions.write);
  for (const doc of catalog)
    for (const glob of globs)
      for (const root of [".komuta/harness/", ".github/", ".github/workflows/"])
        assert.equal(
          matchesAny(root + sample(glob), doc.data.permissions.write),
          false,
          `${doc.data.id} writes ${root + sample(glob)}`,
        );
});

test("roles can run the commands their skills require", () => {
  for (const doc of catalog) {
    const { exec } = doc.data.permissions;
    const skills = doc.data.skills;
    if (skills.includes("definition-of-done") || skills.includes("verification-before-completion"))
      assert.ok(exec.includes("check"), `${doc.data.id} needs check`);
    if (skills.includes("story-handoff"))
      assert.ok(exec.includes("check") || exec.includes("agents"), `${doc.data.id} needs validate`);
    if (skills.includes("tdd")) assert.ok(exec.includes("test"), `${doc.data.id} needs test`);
  }
});

const NPM_EXEC = {
  check: "check",
  build: "build",
  lint: "lint",
  typecheck: "typecheck",
  duplicates: "duplicates",
  migrate: "migrate",
  test: "test",
  team: "agents",
  agents: "agents",
};
const INSIDE_CHECK = new Set(["agents", "lint", "typecheck", "test", "duplicates"]);
const REFERENCE_SKILLS = new Set(["repo-conventions"]);

function commandsOf(body) {
  const out = new Set();
  for (const m of body.matchAll(/npm run ([a-z]+)/g)) out.add(NPM_EXEC[m[1]]);
  if (/npx prettier --write/.test(body)) out.add("format");
  for (const m of body.matchAll(/komuta-agents ([a-z]+)/g))
    out.add(m[1] === "merge" ? "merge" : "vcs");
  out.delete(undefined);
  return out;
}

test("roles can run every command named in their skills", () => {
  const project = new Project(join(HARNESS_DIR, "../.."));
  const bodies = new Map(project.skills().map((s) => [s.name, s.body]));
  for (const doc of catalog) {
    const exec = new Set(doc.data.permissions.exec);
    for (const name of doc.data.skills.filter((n) => !REFERENCE_SKILLS.has(n)))
      for (const need of commandsOf(bodies.get(name)))
        assert.ok(
          exec.has(need) || (INSIDE_CHECK.has(need) && exec.has("check")),
          `${doc.data.id} uses ${name}, which runs ${need}`,
        );
  }
});

test("every handoff artifact that is produced is consumed", () => {
  const consumed = new Set(catalog.flatMap((d) => d.data.handoff.consumes));
  const produced = catalog
    .flatMap((d) => d.data.handoff.produces)
    .filter((a) => a.startsWith("doc:"));
  for (const artifact of produced)
    if (!["doc:assessment", "doc:team"].includes(artifact))
      assert.ok(consumed.has(artifact), `${artifact} has no consumer`);
});

test("every role has a short profile that says what its proficiency says", () => {
  for (const doc of catalog) {
    const { id, proficiency } = doc.data;
    const text = sections(doc.body).get(PROFILE_SECTION);
    assert.ok(text, `${id} has no profile section`);
    assert.ok(text.split("\n").filter((l) => l.trim()).length <= PROFILE_LINE_LIMIT, id);
    assert.ok(text.includes(`**Seviye:** ${LEVEL_LABELS[proficiency.level]}.`), id);
    assert.ok(text.includes("Türkçe C2, İngilizce C2"), id);
    assert.match(text, /talep hangi dildeyse o dilde/, id);
    assert.ok(Object.keys(proficiency.domains).length > 0, id);
    for (const other of proficiency.delegates) {
      assert.ok(byId.has(other) && other !== id, `${id} delegates to ${other}`);
      assert.notEqual(byId.get(other).data.kind, "orchestrator", `${id} delegates to ${other}`);
      assert.ok(text.includes(`\`${other}\``), `${id} does not name ${other}`);
    }
  }
});

test("developers are senior, architect and orchestrator principal", () => {
  const level = (id) => byId.get(id).data.proficiency.level;
  for (const id of [...APP_DEVELOPERS, "data-engineer", "devops"])
    assert.equal(level(id), "senior", id);
  assert.equal(level("architect"), "principal");
  assert.equal(level("orchestrator"), "principal");
});

const TEMPLATE = join(HARNESS_DIR, "../..");
const readJson = (file) => JSON.parse(readFileSync(join(TEMPLATE, file), "utf8"));
const packages = ["package.json", "backend/package.json", "frontend/package.json"].map(readJson);
const shipped = (name) =>
  packages.some((pkg) => name in { ...pkg.dependencies, ...pkg.devDependencies });

test("every stack entry is a technology the template ships", () => {
  const schema = readJson(".komuta/harness/schemas/role.schema.json");
  const stack = Object.keys(schema.properties.proficiency.properties.stack.properties);
  const evidence = {
    typescript: shipped("typescript"),
    node: Boolean(packages[0].engines?.node),
    express: shipped("express"),
    postgresql: shipped("pg"),
    zod: shipped("zod"),
    react: shipped("react"),
    vite: shipped("vite"),
    tailwind: shipped("tailwindcss"),
    "tanstack-query": shipped("@tanstack/react-query"),
    "radix-ui": shipped("radix-ui"),
    "node-test": /node --test/.test(packages[1].scripts.test),
    vitest: shipped("vitest"),
    "testing-library": shipped("@testing-library/react"),
    docker: existsSync(join(TEMPLATE, "Dockerfile")),
    python: existsSync(join(TEMPLATE, "scripts/dev.py")),
  };
  assert.deepEqual(stack.toSorted(), Object.keys(evidence).toSorted());
  for (const [name, found] of Object.entries(evidence)) assert.ok(found, `${name} is not shipped`);
});

const LICENSES = [
  ["wshobson/agents", "wshobson-agents.txt", "Copyright (c) 2024 Seth Hobson"],
  ["VoltAgent", "voltagent-subagents.txt", "Copyright (c) 2025 VoltAgent"],
  ["Financial-Times", "ft-engineering-progression.txt", "Copyright (c) 2019 Financial Times"],
];

test("every adapted source is attributed and its license text ships", () => {
  for (const doc of catalog) {
    const source = doc.data.metadata?.source ?? "";
    assert.match(source, /Financial-Times\/engineering-progression/, doc.data.id);
    assert.match(source, /text rewritten/, doc.data.id);
    for (const [name, file, copyright] of LICENSES) {
      if (!source.includes(name)) continue;
      assert.ok(source.includes(copyright), `${doc.data.id} cites ${name} without ${copyright}`);
      const license = readFileSync(join(HARNESS_DIR, "catalog/licenses", file), "utf8");
      assert.ok(license.startsWith(`MIT License\n\n${copyright}\n`), file);
    }
  }
});

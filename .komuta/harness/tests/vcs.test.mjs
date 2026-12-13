import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { REQUEST } from "../lib/assessor.mjs";
import { main } from "../lib/cli.mjs";
import { commitInfo, trailer } from "../lib/git.mjs";
import {
  cleanMerge,
  guardRange,
  isSaveBranch,
  matchesSource,
  mayCommitOnMain,
  policyRelaxations,
  roleRelaxations,
  rulesAt,
} from "../lib/guard.mjs";
import { commandViolation } from "../lib/policy.mjs";
import { Project } from "../lib/project.mjs";
import { assess, composeTeam } from "../lib/team.mjs";
import { joinFrontmatter, splitFrontmatter } from "../lib/text.mjs";
import {
  branch,
  commit,
  guard,
  hooksInstall,
  merge,
  park,
  parkedPath,
  SANDBOX_MARKERS,
  scrub,
  trustsPullRequestMerges,
  unpark,
  vcsStatus,
} from "../lib/vcs.mjs";
import { validateProject } from "../lib/validate.mjs";
import { HARNESS_DIR } from "./helpers.mjs";

const TEMPLATE = join(HARNESS_DIR, "../..");
const STORY = ".komuta/work/stories/STORY-001.md";
const FAKE_TOKEN = `ghp_${"A1b2C3d4".repeat(5)}`;

function sh(root, args, env = {}) {
  const run = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  if (run.status !== 0) throw new Error(`git ${args.join(" ")}: ${run.stderr}`);
  return run.stdout;
}

const TRUST = { trustPullRequestMerges: true };

const PLATFORM = (email, name) => ({
  GIT_AUTHOR_NAME: name,
  GIT_AUTHOR_EMAIL: email,
  GIT_COMMITTER_NAME: name,
  GIT_COMMITTER_EMAIL: email,
});

function checkpoint(root, message = "Checkpoint") {
  sh(root, ["add", "-A"]);
  sh(
    root,
    ["commit", "-q", "--allow-empty", "-m", message],
    PLATFORM("checkpoint@komuta.invalid", "Komuta Sandbox"),
  );
  return sh(root, ["rev-parse", "HEAD"]).trim();
}

const S_REQUEST =
  "Şirketimiz için tek sayfalık bir tanıtım sitesi istiyoruz. Hizmetlerimiz bir listede görünsün ve ziyaretçi arama ile filtreleyebilsin.\n";
const REVIEWED_S_REQUEST =
  "Şirketimiz için tek sayfalık bir tanıtım sitesi ve iletişim formu istiyoruz. Ziyaretçiler üye olup kendi mesajlarını görebilsin.\n";
const M_REQUEST =
  "Güzellik salonumuz için online randevu sistemi istiyoruz. Müşteriler hizmet ve çalışan seçip uygun saatlere randevu alsın, randevudan bir gün önce SMS veya e-posta ile hatırlatma gitsin. Yönetici panelinden hizmetler, süreler ve vardiyalar tanımlansın.\n";

const PROJECT_STATE = [
  ".komuta/work",
  ".komuta/team/team.yaml",
  ".komuta/team/agents",
  ".komuta/team/assessment.md",
  ".komuta/team/usage.jsonl",
  ".komuta/team/checks.jsonl",
  ".komuta/team/models.override.yaml",
];

async function gitProject(t, request = REVIEWED_S_REQUEST) {
  const root = mkdtempSync(join(tmpdir(), "komuta-vcs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(TEMPLATE, root, {
    recursive: true,
    filter: (src) => !/[/\\](node_modules|npm-cache|\.git)([/\\]|$)/.test(src),
  });
  for (const state of PROJECT_STATE) rmSync(join(root, state), { recursive: true, force: true });
  const sync = spawnSync(
    process.execPath,
    [join(root, ".komuta/harness/bin/komuta-agents"), "sync"],
    {
      cwd: root,
      encoding: "utf8",
    },
  );
  if (sync.status !== 0) throw new Error(`sync: ${sync.stderr}`);
  sh(root, ["init", "-q", "-b", "main"]);
  if (existsSync(join(TEMPLATE, "node_modules"))) {
    const type = process.platform === "win32" ? "junction" : "dir";
    symlinkSync(join(TEMPLATE, "node_modules"), join(root, "node_modules"), type);
    appendFileSync(join(root, ".git/info/exclude"), "/node_modules\n");
  }
  sh(root, ["add", "-A"]);
  sh(
    root,
    ["commit", "-q", "-m", "Initial project from Komuta template"],
    PLATFORM("sandbox@komuta.invalid", "Komuta"),
  );
  sh(root, ["config", "user.name", "Agent"]);
  sh(root, ["config", "user.email", "agent@example.invalid"]);
  const project = new Project(root);
  project.write(REQUEST, request);
  assess(project);
  assess(project, { reviewed: true });
  await composeTeam(project, { date: "2026-11-25" });
  const composed = await commit(project, {
    role: "orchestrator",
    story: "none",
    message: "chore(team): compose",
  });
  assert.equal(composed.committed, true, composed.problems.join("\n"));
  return project;
}

function storyText(data = {}, sections = {}) {
  const all = {
    Spec: "Contact form sends mail.",
    "Dev notes": "",
    Review: "",
    Security: "",
    "QA results": "",
    ...sections,
  };
  const body = Object.entries(all)
    .map(([name, value]) => `## ${name}\n${value}\n`)
    .join("\n");
  return joinFrontmatter(
    {
      id: "STORY-001",
      title: "Contact form",
      status: "draft",
      role: "fullstack-dev",
      owner: "fullstack-dev",
      "depends-on": [],
      files: ["frontend/src/**"],
      "review-rounds": 0,
      "review-verdict": "pending",
      "security-verdict": "not-required",
      ...data,
    },
    `\n${body}`,
  );
}

function update(project, data = {}, sections = {}) {
  const current = project.read(STORY);
  const { data: before } = splitFrontmatter(current);
  const parts = Object.fromEntries(
    [...current.matchAll(/^## (.+)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)].map((m) => [
      m[1],
      m[2].trim(),
    ]),
  );
  project.write(STORY, storyText({ ...before, ...data }, { ...parts, ...sections }));
}

async function ok(project, options) {
  const result = await commit(project, options);
  assert.equal(result.committed, true, (result.problems ?? []).join("\n"));
  return result;
}

async function readyStory(project) {
  project.write(STORY, storyText());
  await ok(project, { role: "orchestrator", story: "none", message: "docs(story): draft" });
  update(project, { status: "ready" });
  await ok(project, { role: "orchestrator", story: "none", message: "docs(story): ready" });
}

async function doneStory(project) {
  await readyStory(project);
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "chore(story): start" });
  project.write("frontend/src/contact.css", ".contact { color: red; }\n");
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "feat(contact): style" });
  update(project, { status: "in-review" }, { "Dev notes": "Added the style." });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "docs(story): review" });
  update(project, { status: "done", "review-verdict": "approved" }, { Review: "Approved." });
  await ok(project, { role: "reviewer", story: "STORY-001", message: "docs(review): approve" });
}

test("an S story without accounts is reviewed by its developer and merges guarded", async (t) => {
  const project = await gitProject(t, S_REQUEST);
  assert.ok(!project.team().roles.some((r) => r.id === "reviewer"));
  await readyStory(project);
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "chore(story): start" });
  project.write("frontend/src/contact.css", ".contact { color: red; }\n");
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "feat(contact): style" });
  update(project, { status: "in-review" }, { "Dev notes": "Added the style." });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "docs(story): review" });
  update(
    project,
    { status: "done", "review-verdict": "approved" },
    { Review: "Checklists applied." },
  );
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "docs(review): self" });
  assert.deepEqual(merge(project).stories, ["STORY-001"]);
  assert.deepEqual(guard(project, { record: true }).problems, []);
});

test("a story goes from draft to a guarded merge on main", async (t) => {
  const project = await gitProject(t);
  await doneStory(project);
  const result = merge(project);
  assert.deepEqual(result.stories, ["STORY-001"]);
  const info = commitInfo(project.root, result.sha);
  assert.equal(info.parents.length, 2);
  assert.equal(trailer(info, "Komuta-Merge"), "STORY-001");
  assert.equal(vcsStatus(project).branch, "main");
  assert.deepEqual(vcsStatus(project).storyBranches, []);
  const guarded = guard(project, { record: true });
  assert.deepEqual(guarded.problems, []);
  assert.equal(vcsStatus(project).guarded, result.sha);
});

test("commit formats story files with Prettier before the guard compares sections", async (t) => {
  const project = await gitProject(t);
  project.write(
    STORY,
    storyText({}, { Spec: "Contact form sends mail.\nCriteria:\n* one\n* two" }),
  );
  await ok(project, { role: "orchestrator", story: "none", message: "docs(story): draft" });
  const committed = sh(project.root, ["show", `HEAD:${STORY}`]);
  assert.match(committed, /^## Spec\n\nContact form sends mail\./m);
  assert.match(committed, /^- one\n- two$/m);
  update(project, { status: "ready" });
  await ok(project, { role: "orchestrator", story: "none", message: "docs(story): ready" });
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" }, { "Dev notes": "Started:\n* form\n* mail" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "chore(story): start" });
});

test("commit formats the design brief with Prettier", async (t) => {
  const project = await gitProject(t);
  const brief = ".komuta/work/ux/design.md";
  const flow = ".komuta/work/ux/flows/booking.md";
  project.write(
    brief,
    "# Design brief\n\n## Typography\n* Outfit for headings\n* Inter for text\n",
  );
  project.write(flow, "# Booking\n\n* Pick a service\n* Pick a time\n");
  await ok(project, { role: "ux-designer", story: "none", message: "docs(ux): design brief" });
  assert.match(
    sh(project.root, ["show", `HEAD:${brief}`]),
    /^- Outfit for headings\n- Inter for text$/m,
  );
  assert.match(sh(project.root, ["show", `HEAD:${flow}`]), /^- Pick a service\n- Pick a time$/m);
});

test("a team.yaml commit must record the project's harness version", async (t) => {
  const project = await gitProject(t);
  const file = ".komuta/team/team.yaml";
  const original = project.read(file);
  project.write(file, original.replace(/^harness: .*$/m, "harness: 0.1.0"));
  const refused = await commit(project, { role: "orchestrator", story: "none", message: "pin" });
  assert.equal(refused.committed, false);
  assert.match(refused.problems.join(), /must record harness/);
  const body = original.replace(/^harness: .*\n/m, "");
  const forged = [
    `note: ["x\nharness: ${project.version}"]\n${body}harness: 0.1.0\n`,
    `note: ["x\nharness: ${project.version}"]\n${body}"harness": 0.1.0\n`,
  ];
  for (const text of forged) {
    project.write(file, text);
    const staged = await commit(project, { role: "orchestrator", story: "none", message: "pin" });
    assert.equal(staged.committed, false, text);
    assert.match(staged.problems.join(), /must record harness/);
  }
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "chore: pin",
    "-m",
    "Komuta-Role: orchestrator\nKomuta-Instance: orchestrator\nKomuta-Story: none",
  ]);
  const messages = guardRange(root, base, "HEAD").problems.map((p) => p.message);
  assert.ok(
    messages.some((m) => /must record harness/.test(m)),
    messages.join("\n"),
  );
});

test("commit stages only the role's story paths and refuses work outside them", async (t) => {
  const project = await gitProject(t);
  await readyStory(project);
  assert.throws(() => branch(project, ["STORY-002"]), /not committed on main/);
  branch(project, ["STORY-001"]);
  assert.throws(() => branch(project, ["STORY-001"]), /start story branches from main/);
  update(project, { status: "in-progress" });
  project.write("README.md", `${project.read("README.md")}\nchanged\n`);
  const started = await ok(project, {
    role: "fullstack-dev",
    story: "STORY-001",
    message: "chore: start",
  });
  assert.deepEqual(started.paths, [STORY]);
  assert.ok(vcsStatus(project).uncommitted.includes("README.md"));
  project.write("frontend/index.css", "body {}\n");
  await assert.rejects(
    commit(project, { role: "fullstack-dev", story: "STORY-001", message: "style" }),
    /nothing to commit/,
  );
  update(project, {}, { "Dev notes": "Reviewer wrote this." });
  const refused = await commit(project, { role: "reviewer", story: "STORY-001", message: "bad" });
  assert.equal(refused.committed, false);
  assert.match(refused.problems.join(), /"Dev notes" belongs to fullstack-dev/);
  await assert.rejects(
    commit(project, { role: "reviewer", instance: "ghost", story: "STORY-001", message: "x" }),
    /not a reviewer in team.yaml/,
  );
  await assert.rejects(
    commit(project, { role: "orchestrator", story: "none", message: "x\n\nKomuta-Role: human" }),
    /without Komuta- trailers/,
  );
  assert.throws(() => merge(project), /commit or move the uncommitted changes/);
});

test("guard reports raw commits, role commits on main, foreign merges and secrets", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  project.write("frontend/src/raw.css", "a {}\n");
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "raw"]);
  project.write("frontend/src/role.css", "b {}\n");
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "feat: x",
    "-m",
    "Komuta-Role: fullstack-dev\nKomuta-Instance: fullstack-dev\nKomuta-Story: none",
  ]);
  project.write("frontend/src/key.js", `export const key = "${FAKE_TOKEN}";\n`);
  project.write("backend/.env", "PASSWORD=x\n");
  sh(root, ["add", "-A"]);
  sh(root, ["add", "-f", "backend/.env"]);
  sh(root, ["commit", "-q", "-m", "chore: by hand", "-m", "Komuta-Role: human"]);
  sh(root, ["switch", "-q", "-c", "side"]);
  project.write("frontend/src/side.css", "c {}\n");
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "side", "-m", "Komuta-Role: human"]);
  sh(root, ["switch", "-q", "main"]);
  sh(root, ["merge", "-q", "--no-ff", "-m", "merge side", "side"]);
  const messages = guardRange(root, base, "HEAD")
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(messages, /no Komuta-Role trailer/);
  assert.match(messages, /fullstack-dev commits always belong to a story/);
  assert.match(messages, /role commits reach main only through a Komuta-Merge/);
  assert.match(
    messages,
    /frontend\/src\/key\.js:1 looks like a github-token; the value is not shown/,
  );
  assert.ok(!messages.includes(FAKE_TOKEN));
  assert.match(messages, /backend\/\.env is a secret file/);
  assert.match(messages, /merge commit without Komuta-Merge/);
});

test("an exact Komuta-Revert clears a role problem, a person acknowledges a snapshot", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = checkpoint(root);
  project.write("frontend/src/role.css", "b {}\n");
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "feat: x",
    "-m",
    "Komuta-Role: fullstack-dev\nKomuta-Story: none",
  ]);
  const bad = sh(root, ["rev-parse", "HEAD"]).trim();
  sh(root, ["revert", "--no-edit", "--no-commit", "HEAD"]);
  sh(root, ["commit", "-q", "-m", "Revert x", "-m", `Komuta-Role: human\nKomuta-Revert: ${bad}`]);
  assert.deepEqual(guardRange(root, base, "HEAD").problems, []);
  project.write("notes.txt", "outside every role\n");
  const snapshot = checkpoint(root, "Save");
  const before = guardRange(root, base, "HEAD").problems;
  assert.equal(before.length, 1);
  assert.match(before[0].message, /outside any role's write area/);
  sh(root, [
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "Acknowledge too briefly",
    "-m",
    `Komuta-Role: human\nKomuta-Ack: ${snapshot.slice(0, 7)}`,
  ]);
  assert.equal(guardRange(root, base, "HEAD").problems.length, 1);
  sh(root, [
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "Acknowledge",
    "-m",
    `Komuta-Role: human\nKomuta-Ack: ${snapshot.slice(0, 12)}`,
  ]);
  assert.deepEqual(guardRange(root, base, "HEAD").problems, []);
});

test("a story merge must close done stories and add nothing of its own", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  await readyStory(project);
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "start" });
  assert.throws(() => merge(project), /STORY-001 is in-progress; merge only done stories/);
  sh(root, ["switch", "-q", "main"]);
  sh(root, ["merge", "-q", "--no-ff", "--no-commit", "story/001"]);
  project.write("frontend/src/extra.css", "evil {}\n");
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "Merge",
    "-m",
    "Komuta-Role: fullstack-dev\nKomuta-Story: none\nKomuta-Merge: STORY-001",
  ]);
  const messages = guardRange(root, base, "HEAD")
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(messages, /STORY-001 is in-progress; only done stories are merged/);
  assert.match(messages, /story merges are orchestrator commits/);
  assert.match(messages, /extra\.css differs from both parents/);
});

test("park keeps an unfinished story as a patch and unpark brings it back", async (t) => {
  const project = await gitProject(t);
  await readyStory(project);
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "start" });
  project.write("frontend/src/half.css", "half {}\n");
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "half" });
  const parked = await park(project, "STORY-001");
  assert.equal(parked.committed, true, (parked.problems ?? []).join());
  assert.equal(vcsStatus(project).branch, "main");
  assert.ok(project.exists(parkedPath("STORY-001")));
  assert.ok(!existsSync(join(project.root, "frontend/src/half.css")));
  assert.deepEqual(guard(project).problems, []);
  const back = await unpark(project, "STORY-001");
  assert.equal(back.committed, true, (back.problems ?? []).join());
  assert.equal(vcsStatus(project).branch, "story/001");
  assert.ok(existsSync(join(project.root, "frontend/src/half.css")));
  assert.ok(!project.exists(parkedPath("STORY-001")));
});

test("scrub rebuilds unsaved commits without a committed secret", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const saved = checkpoint(root);
  project.write("frontend/src/key.js", `export const key = "${FAKE_TOKEN}";\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "oops", "-m", "Komuta-Role: human"]);
  const leaked = sh(root, ["rev-parse", "HEAD"]).trim();
  project.write("frontend/src/later.css", "later {}\n");
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "later", "-m", "Komuta-Role: human"]);
  assert.throws(() => scrub(project, leaked), /--confirm/);
  assert.throws(() => scrub(project, saved, { confirm: true }), /rotate the secret instead/);
  const result = scrub(project, leaked, { confirm: true });
  assert.deepEqual(result.paths, ["frontend/src/key.js"]);
  assert.equal(result.rewritten, 2);
  assert.deepEqual(guardRange(root, saved, "HEAD").problems, []);
  assert.equal(sh(root, ["log", "--format=%s", "-2"]).trim(), "later\noops");
  assert.ok(existsSync(join(root, "frontend/src/key.js")));
  assert.ok(sh(root, ["status", "--porcelain"]).includes("frontend/src/key.js"));
});

test("mass deletions and protected harness files are refused", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  const victims = sh(root, ["ls-files", ".komuta/harness"]).trim().split("\n").slice(0, 21);
  sh(root, ["rm", "-q", "--", ...victims]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "cleanup",
    "-m",
    "Komuta-Role: orchestrator\nKomuta-Story: none",
  ]);
  const messages = guardRange(root, base, "HEAD")
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(messages, /21 files deleted; the limit is 20/);
  assert.match(messages, /\.komuta\/harness\/.* is protected/);
});

function withSandboxEnv(value, run) {
  const previous = process.env.KOMUTA_SANDBOX;
  if (value === undefined) delete process.env.KOMUTA_SANDBOX;
  else process.env.KOMUTA_SANDBOX = value;
  try {
    return run();
  } finally {
    if (previous === undefined) delete process.env.KOMUTA_SANDBOX;
    else process.env.KOMUTA_SANDBOX = previous;
  }
}

function installHooksOutsideSandbox(project) {
  return withSandboxEnv(undefined, () => hooksInstall(project, { markers: [] }));
}

test("the commit-msg guard and hooks install work outside the sandbox only", async (t) => {
  const project = await gitProject(t);
  const out = [];
  const io = { out: (s) => out.push(s), err: (s) => out.push(s) };
  project.write("frontend/src/key.js", `export const key = "${FAKE_TOKEN}";\n`);
  sh(project.root, ["add", "-A"]);
  project.write(".git/MSG", "chore: by hand\n\nKomuta-Role: human\n");
  assert.equal(
    await main(["guard", "--message", join(project.root, ".git/MSG")], io, project.root),
    1,
  );
  assert.match(out.join(""), /looks like a github-token/);
  project.write(".git/MSG", "chore: no trailer\n");
  assert.equal(
    await main(["guard", "--message", join(project.root, ".git/MSG")], io, project.root),
    1,
  );
  assert.match(out.join(""), /add a Komuta-Role trailer/);
  assert.throws(
    () => withSandboxEnv("1", () => hooksInstall(project, { markers: [] })),
    /hooks are not installed/,
  );
  assert.throws(
    () => withSandboxEnv(undefined, () => hooksInstall(project, { markers: [project.root] })),
    /hooks are not installed/,
  );
  assert.deepEqual(SANDBOX_MARKERS, ["/opt/komuta/templates"]);
  const file = installHooksOutsideSandbox(project);
  assert.ok(existsSync(file));
  assert.throws(() => installHooksOutsideSandbox(project), /already exists/);
});

test("command policy catches pushes, hook bypasses and recursive deletes behind wrappers", () => {
  const policy = project_policy();
  const hit = (command) => commandViolation(command, policy)?.id ?? null;
  assert.equal(hit("git push origin main"), "push");
  assert.equal(hit("FOO=1 git -C app push --force"), "push");
  assert.equal(hit("npm test && git push"), "push");
  assert.equal(hit("echo $(git push)"), "push");
  assert.equal(hit("git -c core.hooksPath=/dev/null commit -m x"), "hooks-path");
  assert.equal(hit("git commit --no-verify -m x"), "no-verify");
  assert.equal(hit("sudo rm -rf build"), "recursive-delete");
  assert.equal(hit("git reset --hard HEAD~1"), "reset-hard");
  assert.equal(hit("git status && npm test"), null);
  assert.equal(hit("rm file.txt"), null);
  for (const [command, id] of [
    ["(git push)", "push"],
    ["true & git push", "push"],
    ["/usr/bin/git push", "push"],
    ["sh -c 'git push origin main'", "push"],
    ['bash -lc "npm test; git push"', "push"],
    ["git --git-dir .git push", "push"],
    ["git -c alias.p=push p", "git-alias"],
    ["git config --local core.hooksPath /dev/null", "hooks-path"],
    ["git commit -n -m x", "no-verify-commit"],
    ["git commit -qnm x", "no-verify-commit"],
    ["git reset -q --hard", "reset-hard"],
    ["rm -f -r build", "recursive-delete"],
    ["env -i FOO=1 nohup git push", "push"],
    ["eval git push", "push"],
    ["kubectl apply -f deploy.yaml", "deploy-kubectl"],
  ])
    assert.equal(hit(command), id, command);
  for (const command of ['git commit -m "fix -n handling"', "git log -n 5", "rm -f file.txt"])
    assert.equal(hit(command), null, command);
});

function project_policy() {
  return new Project(TEMPLATE).yaml(".komuta/harness/policies/base.yaml");
}

test("the spec owner opens and readies stories on main in a standard team", async (t) => {
  const project = await gitProject(t, M_REQUEST);
  assert.equal(project.team().ceremony, "standard");
  const base = sh(project.root, ["rev-parse", "HEAD"]).trim();
  project.write(STORY, storyText({ role: "backend-dev", owner: "backend-dev" }));
  await ok(project, { role: "product-analyst", story: "none", message: "docs(story): draft" });
  update(project, { status: "ready" });
  const early = await commit(project, { role: "orchestrator", story: "none", message: "ready" });
  assert.match(early.problems.join(), /orchestrator may not move/);
  await ok(project, { role: "product-analyst", story: "none", message: "docs(story): ready" });
  assert.deepEqual(guardRange(project.root, base, "HEAD").problems, []);
  project.write("backend/src/x.ts", "export const x = 1;\n");
  const direct = await commit(project, { role: "backend-dev", story: "none", message: "x" });
  assert.match(direct.problems.join(), /reach main only through a Komuta-Merge/);
});

test("planning roles commit on main and an upgrade may not relax the policy", () => {
  const rules = { ...rulesAt(new Project(TEMPLATE)), team: { ceremony: "full", roles: [] } };
  for (const role of ["orchestrator", "planner", "product-analyst", "architect", "ux-designer"])
    assert.equal(mayCommitOnMain(rules, { role }, "none"), true, role);
  for (const role of ["backend-dev", "reviewer", "devops", "qa"])
    assert.equal(mayCommitOnMain(rules, { role }, "none"), false, role);
  assert.equal(mayCommitOnMain(rules, { role: "architect" }, "STORY-001"), false);
  const before = project_policy();
  assert.deepEqual(policyRelaxations(before, before), []);
  const after = {
    ...before,
    "secret-files": before["secret-files"].filter((g) => g !== "**/*.pem"),
    "secret-allow": [...before["secret-allow"], "**/.env.local"],
    commands: before.commands.slice(1),
    "max-deletions": 500,
  };
  const found = policyRelaxations(before, after).join("\n");
  assert.match(found, /secret-files lost "\*\*\/\*\.pem"/);
  assert.match(found, /secret-allow gained/);
  assert.match(found, /commands lost/);
  assert.match(found, /max-deletions rose from 20 to 500/);
  const gate = { ...before, gates: [{ ...before.gates[0], approver: "anyone" }] };
  assert.match(policyRelaxations(before, gate).join(), /gates lost/);
  const roles = rules.roles;
  assert.deepEqual(roleRelaxations(roles, roles), []);
  const widened = new Map(roles);
  const dev = roles.get("fullstack-dev");
  widened.set("fullstack-dev", {
    ...dev,
    permissions: { ...dev.permissions, write: ["**"], network: true },
  });
  widened.set("deployer", { id: "deployer", permissions: { write: ["**"] } });
  const relaxed = roleRelaxations(roles, widened).join("\n");
  assert.match(relaxed, /role fullstack-dev write gained "\*\*"/);
  assert.match(relaxed, /role fullstack-dev gained network/);
  assert.match(relaxed, /role deployer was added/);
  assert.ok(isSaveBranch("komuta/sandbox-1") && isSaveBranch("refs/heads/komuta/x"));
  assert.ok(!isSaveBranch("STORY-001") && !isSaveBranch("feature/komuta"));
});

test("guard --record refuses an explicit range and story schema errors are reported", async (t) => {
  const project = await gitProject(t);
  assert.throws(() => guard(project, { range: "HEAD~1..HEAD", record: true }), /without --range/);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  const broken = storyText().replace(/^files: .*\n/m, "");
  project.write(STORY, broken);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "story", "-m", "Komuta-Role: orchestrator\nKomuta-Story: none"]);
  project.write("frontend/src/key.js", `const key = "${FAKE_TOKEN}";\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "key", "-m", "Komuta-Role: human"]);
  const messages = guardRange(root, base, "HEAD")
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(messages, /STORY-001: .*files/);
  assert.match(messages, /looks like a github-token/);
});

test("the secret scan sees through diff attributes and diff-header lookalikes", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  project.write(".gitattributes", "*.txt -diff\n");
  project.write("frontend/src/notes.txt", `token ${FAKE_TOKEN}\n`);
  project.write("frontend/src/odd.md", `++ /dev/null\n${FAKE_TOKEN.replace("A1", "B2")}\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "files", "-m", "Komuta-Role: human"]);
  const files = guardRange(root, base, "HEAD").problems.map((p) => p.file);
  assert.ok(files.includes("frontend/src/notes.txt"));
  assert.ok(files.includes("frontend/src/odd.md"));
  sh(root, ["config", "diff.noprefix", "true"]);
  const plain = guardRange(root, base, "HEAD").problems.map((p) => p.file);
  assert.ok(plain.includes("frontend/src/notes.txt"), plain.join());
});

test("a GitHub pull request merge is checked only for what the merge itself adds", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  sh(root, ["switch", "-q", "-c", "fix"]);
  project.write("docs-note.md", "A note.\n");
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "docs: note", "-m", "Komuta-Role: human"]);
  sh(root, ["switch", "-q", "main"]);
  sh(root, ["merge", "-q", "--no-ff", "fix", "-m", "Merge pull request #7 from org/fix"]);
  assert.deepEqual(guardRange(root, base, "HEAD", TRUST).problems, []);
  assert.match(
    guardRange(root, base, "HEAD")
      .problems.map((p) => p.message)
      .join("\n"),
    /merge commit without Komuta-Merge/,
  );
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["merge", "-q", "--no-ff", "--no-commit", "fix"]);
  project.write("frontend/src/key.js", `const key = "${FAKE_TOKEN}";\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "Merge pull request #8 from org/fix"]);
  const problems = guardRange(root, base, "HEAD", TRUST)
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(problems, /frontend\/src\/key\.js.*github-token/);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["switch", "-q", "-c", "hidden"]);
  project.write("frontend/src/hidden.js", `const key = "${FAKE_TOKEN}";\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "feat: hidden"]);
  sh(root, ["switch", "-q", "main"]);
  sh(root, ["merge", "-q", "--no-ff", "hidden", "-m", "Merge pull request #9 from org/hidden"]);
  const hidden = guardRange(root, base, "HEAD", TRUST)
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(hidden, /frontend\/src\/hidden\.js.*github-token/);
  assert.match(hidden, /no Komuta-Role trailer/);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["branch", "-q", "-D", "hidden"]);
  project.write("README.md", `${project.read("README.md")}\nMain moved.\n`);
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "docs: main moved", "-m", "Komuta-Role: human"]);
  sh(root, ["switch", "-q", "fix"]);
  sh(root, ["merge", "-q", "--no-ff", "main", "-m", "Merge branch 'main' into fix"]);
  assert.deepEqual(guardRange(root, "main", "fix").problems, []);
  sh(root, ["switch", "-q", "main"]);
  sh(root, ["merge", "-q", "--no-ff", "fix", "-m", "Merge pull request #10 from org/fix"]);
  assert.deepEqual(guardRange(root, base, "HEAD", TRUST).problems, []);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["switch", "-q", "-c", "STORY-009"]);
  project.write("frontend/src/story.ts", "export const story = 1;\n");
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "feat: story",
    "-m",
    "Komuta-Role: fullstack-dev\nKomuta-Story: none",
  ]);
  sh(root, ["switch", "-q", "main"]);
  sh(root, [
    "merge",
    "-q",
    "--no-ff",
    "STORY-009",
    "-m",
    "Merge pull request #11 from org/STORY-009",
  ]);
  const storyPr = guardRange(root, base, "HEAD", TRUST)
    .problems.map((p) => p.message)
    .join("\n");
  assert.doesNotMatch(storyPr, /reach main only/);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, [
    "merge",
    "-q",
    "--no-ff",
    "STORY-009",
    "-m",
    "Merge pull request #12 from org/komuta/sandbox-1",
  ]);
  const savePr = guardRange(root, base, "HEAD", TRUST)
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(savePr, /reach main only/);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["branch", "-q", "-D", "STORY-009"]);
  project.write(".komuta/work/architecture.md", "# Architecture\n");
  project.write("eslint.config.js", `${project.read("eslint.config.js")}\n`);
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "docs: architecture",
    "-m",
    "Komuta-Role: architect\nKomuta-Story: none",
  ]);
  const planning = guardRange(root, base, "HEAD")
    .problems.map((p) => p.message)
    .join("\n");
  assert.match(planning, /eslint\.config\.js: on main a planning role writes only under/);
  assert.doesNotMatch(planning, /architecture\.md: on main/);
  sh(root, ["reset", "-q", "--hard", base]);
  sh(root, ["merge", "-q", "--no-ff", "fix", "-m", "Merge branch 'fix'"]);
  assert.match(
    guardRange(root, base, "HEAD")
      .problems.map((p) => p.message)
      .join(),
    /merge commit without Komuta-Merge/,
  );
});

test("the commit-msg hook lets merge, park and harness upgrades through", async (t) => {
  const project = await gitProject(t);
  installHooksOutsideSandbox(project);
  await readyStory(project);
  branch(project, ["STORY-001"]);
  update(project, { status: "in-progress" });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "start" });
  await assert.rejects(park(project, "STORY-002"), /not STORY-002/);
  const parked = await park(project, "STORY-001");
  assert.equal(parked.committed, true, (parked.problems ?? []).join());
  const back = await unpark(project, "STORY-001");
  assert.equal(back.committed, true, (back.problems ?? []).join());
  update(project, { status: "in-review" }, { "Dev notes": "Done." });
  await ok(project, { role: "fullstack-dev", story: "STORY-001", message: "review" });
  update(project, { status: "done", "review-verdict": "approved" }, { Review: "Approved." });
  await ok(project, { role: "reviewer", story: "STORY-001", message: "approve" });
  assert.deepEqual(merge(project).stories, ["STORY-001"]);
  project.write(".komuta/harness/VERSION", "99.0.0\n");
  const io = { out: () => undefined, err: () => undefined };
  assert.equal(await main(["sync"], io, project.root), 0);
  await ok(project, {
    role: "orchestrator",
    story: "none",
    message: "chore(harness): upgrade",
    extra: ["Komuta-Change: harness-upgrade"],
    upgrade: true,
  });
  const after = validateProject(project).problems.map((p) => p.message);
  assert.ok(after.some((m) => /run team rescale after the harness upgrade/.test(m)));
});

test("upgrade succeeds on a composed team and points to the rescale that follows", async (t) => {
  const project = await gitProject(t);
  const source = mkdtempSync(join(tmpdir(), "komuta-source-"));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  cpSync(project.path(".komuta/harness"), source, { recursive: true });
  writeFileSync(join(source, "VERSION"), "0.9.0\n");
  const out = [];
  const io = { out: (s) => out.push(s), err: (s) => out.push(s) };
  assert.equal(await main(["upgrade", "--from", source], io, project.root), 0, out.join(""));
  assert.match(out.join(""), /--change harness-upgrade/);
  assert.match(out.join(""), /npm run team -- rescale/);
  await ok(project, {
    role: "orchestrator",
    story: "none",
    message: "chore(harness): upgrade",
    extra: ["Komuta-Change: harness-upgrade"],
    upgrade: true,
  });
  out.length = 0;
  assert.equal(await main(["team", "rescale", "--check"], io, project.root), 0);
  assert.match(out.join(""), /next: run `npm run team -- rescale` to record the current harness/);
  assert.equal(await main(["team", "rescale"], io, project.root), 0, out.join(""));
  await ok(project, { role: "orchestrator", story: "none", message: "chore(team): rescale" });
  assert.deepEqual(validateProject(project).problems, []);
  writeFileSync(join(source, "VERSION"), "0.9.1\n");
  const validator = join(source, "lib/validate.mjs");
  writeFileSync(
    validator,
    readFileSync(validator, "utf8").replace(
      "const report = new Report();",
      'const report = new Report();\n  report.add("probe", "new-version-only problem");',
    ),
  );
  out.length = 0;
  assert.equal(await main(["upgrade", "--from", source], io, project.root), 1);
  assert.match(out.join(""), /new-version-only problem/);
  assert.doesNotMatch(out.join(""), /commit it with/);
});

test("a merge that rewinds files to an older ancestor is not a sync merge", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const start = sh(root, ["rev-parse", "HEAD"]).trim();
  const file = ".komuta/harness/policies/base.yaml";
  project.write(
    file,
    project
      .read(file)
      .replace(
        "commands:\n",
        'commands:\n  - id: extra\n    prefix: "extra-command"\n    because: "Added later."\n',
      ),
  );
  sh(root, ["add", "-A"]);
  sh(root, ["commit", "-q", "-m", "chore: tighten", "-m", "Komuta-Role: human"]);
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  sh(root, ["checkout", start, "--", file]);
  const tree = sh(root, ["write-tree"]).trim();
  const rewind = sh(root, [
    "commit-tree",
    tree,
    "-p",
    "HEAD",
    "-p",
    start,
    "-m",
    "Merge branch 'main' into main",
  ]).trim();
  sh(root, ["reset", "-q", "--hard", rewind]);
  assert.equal(cleanMerge(root, commitInfo(root, rewind)), false);
  const messages = guardRange(root, base, "HEAD").problems.map((p) => p.message);
  assert.ok(
    messages.some((m) => /merge commit without Komuta-Merge/.test(m)),
    messages.join("\n"),
  );
});

test("an orchestrator upgrade of harness code must match the sandbox template", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const harness = join(root, ".komuta/harness");
  assert.equal(matchesSource(root, "HEAD", harness), true);
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  const file = ".komuta/harness/lib/policy.mjs";
  project.write(file, `${project.read(file)}\nexport const unchecked = true;\n`);
  assert.equal(matchesSource(root, "HEAD", harness), false);
  const refused = await commit(project, {
    role: "orchestrator",
    story: "none",
    message: "chore(harness): upgrade",
    extra: ["Komuta-Change: harness-upgrade"],
    upgrade: true,
  });
  assert.equal(refused.committed, false);
  assert.match(refused.problems.join(), /does not match the sandbox template/);
  sh(root, ["add", "-A"]);
  sh(root, [
    "commit",
    "-q",
    "-m",
    "chore(harness): upgrade",
    "-m",
    "Komuta-Role: orchestrator\nKomuta-Story: none\nKomuta-Change: harness-upgrade",
  ]);
  const messages = guardRange(root, base, "HEAD").problems.map((p) => p.message);
  assert.ok(
    messages.some((m) => /does not match the sandbox template/.test(m)),
    messages.join("\n"),
  );
});

test("platform identities inside merges are checked, GitHub update content is not", async (t) => {
  const project = await gitProject(t);
  const root = project.root;
  const base = sh(root, ["rev-parse", "HEAD"]).trim();
  const file = ".komuta/harness/policies/base.yaml";
  project.write(file, project.read(file).replace(/\n  - id: [^\n]*push[\s\S]*?(?=\n  - id: )/, ""));
  project.write("frontend/src/config.ts", `export const token = "${FAKE_TOKEN}";\n`);
  sh(root, ["add", "-A"]);
  const tree = sh(root, ["write-tree"]).trim();
  const orphan = sh(
    root,
    ["commit-tree", tree, "-m", "Initial project from Komuta template"],
    PLATFORM("sandbox@komuta.invalid", "Komuta"),
  ).trim();
  const at = (sha) => {
    sh(root, ["reset", "-q", "--hard", sha]);
    return guardRange(root, base, "HEAD", TRUST).problems.map((p) => p.message);
  };
  const storyMerge = sh(root, [
    "commit-tree",
    tree,
    "-p",
    base,
    "-p",
    orphan,
    "-m",
    "Merge STORY-001",
    "-m",
    "Komuta-Role: orchestrator\nKomuta-Story: none\nKomuta-Merge: STORY-001",
  ]).trim();
  let messages = at(storyMerge);
  assert.ok(
    messages.some((m) => /parentless commit inside a merge/.test(m)),
    messages.join("\n"),
  );
  assert.ok(
    messages.some((m) => /shares no history/.test(m)),
    messages.join("\n"),
  );
  const inner = sh(root, [
    "commit-tree",
    tree,
    "-p",
    base,
    "-p",
    orphan,
    "-m",
    "Merge pull request #1 from someone/feature",
  ]).trim();
  const outer = sh(root, [
    "commit-tree",
    tree,
    "-p",
    base,
    "-p",
    inner,
    "-m",
    "Merge pull request #2 from org/komuta/sandbox-1",
  ]).trim();
  messages = at(outer);
  assert.ok(
    messages.some((m) => /merge commit without Komuta-Merge/.test(m)),
    messages.join("\n"),
  );
  const saved = { ...process.env };
  t.after(() => {
    for (const key of ["GITHUB_ACTIONS", "GITHUB_EVENT_NAME", "GITHUB_REF"])
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
  });
  Object.assign(process.env, {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "push",
    GITHUB_REF: "refs/heads/main",
  });
  assert.ok(guard(project, { record: true }).problems.length > 0);
  const side = sh(root, ["commit-tree", tree, "-p", base, "-m", "upstream"]).trim();
  const update = sh(
    root,
    ["commit-tree", tree, "-p", base, "-p", side, "-m", "Update from GitHub main"],
    PLATFORM("checkpoint@komuta.invalid", "Komuta Sandbox"),
  ).trim();
  sh(root, ["reset", "-q", "--hard", update]);
  assert.deepEqual(guardRange(root, base, "HEAD").problems, []);
});

test("only a CI push to main trusts GitHub pull request merge subjects", () => {
  const push = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "push", GITHUB_REF: "refs/heads/main" };
  assert.equal(trustsPullRequestMerges(push), true);
  assert.equal(trustsPullRequestMerges({ ...push, GITHUB_EVENT_NAME: "pull_request" }), false);
  assert.equal(trustsPullRequestMerges({ ...push, GITHUB_REF: "refs/heads/komuta/x" }), false);
  assert.equal(trustsPullRequestMerges({}), false);
});

import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import {
  commitInfo,
  currentBranch,
  git,
  isAncestor,
  lines,
  out,
  revParse,
  showFile,
  trailer,
} from "./git.mjs";
import {
  guardedBase,
  guardRange,
  guardStaged,
  lastCheckpoint,
  lastOwnCommit,
  recordGuarded,
  UPGRADE_PATHS,
} from "./guard.mjs";
import { isGenerated } from "./policy.mjs";
import { WORK } from "./project.mjs";
import { insideSandbox, SANDBOX_MARKERS } from "./sandbox.mjs";
import { check } from "./sync.mjs";
import { HARNESS_DRIFT_CODE } from "./team.mjs";
import { matchesAny, splitFrontmatter } from "./text.mjs";
import { validateProject } from "./validate.mjs";

export const MAIN = "main";
export const SAVE_LIMIT = 200;
export const SAVE_WARN = 150;
const STORY_BRANCH = /^story\/(?:[0-9]{3,}|batch-[0-9]+)$/;
const STORY_ID = /^STORY-[0-9]{3,}$/;

const gitDir = (root) => out(root, ["rev-parse", "--absolute-git-dir"]).trim();

export async function withLock(root, action) {
  const file = join(gitDir(root), "komuta-agents.lock");
  let fd;
  try {
    fd = openSync(file, "wx");
  } catch {
    throw new Error(
      `another komuta-agents commit holds ${file}; wait for it, or delete the file if no commit is running`,
    );
  }
  try {
    writeFileSync(fd, `${process.pid} ${new Date().toISOString()}\n`);
    return await action();
  } finally {
    closeSync(fd);
    rmSync(file, { force: true });
  }
}

function statusPaths(root) {
  const parts = out(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]).split("\0");
  const paths = [];
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    if (!entry) continue;
    paths.push(entry.slice(3));
    if (entry[0] === "R" || entry[0] === "C") paths.push(parts[(i += 1)]);
  }
  return [...new Set(paths)];
}

function storyFiles(project, id) {
  const file = `${WORK}/stories/${id}.md`;
  if (!project.exists(file)) throw new Error(`${file} does not exist`);
  return { file, data: project.document(file).data ?? {} };
}

function roleOf(project, role, instance) {
  const doc = project.roles().find((d) => d.data?.id === role);
  if (!doc) throw new Error(`unknown role "${role}"`);
  const team = project.team();
  if (team) {
    const owner = team.roles.find((r) => r.instances.some((i) => i.name === instance));
    if (owner?.id !== role) throw new Error(`instance "${instance}" is not a ${role} in team.yaml`);
  }
  return doc.data;
}

function selectPaths(project, { role, story, change, upgrade }, data) {
  const changed = statusPaths(project.root);
  if (change) return changed.filter((p) => p === change.file);
  if (upgrade) return changed.filter((p) => matchesAny(p, UPGRADE_PATHS) || isGenerated(p));
  const scope = story === "none" ? null : storyFiles(project, story);
  return changed.filter((path) => {
    if (scope && path === scope.file) return true;
    if (isGenerated(path)) return role === "orchestrator";
    if (!matchesAny(path, data.permissions?.write ?? [])) return false;
    return !scope || matchesAny(path, scope.data.files ?? []);
  });
}

function trailers({ role, instance, story, extra = [] }) {
  return [
    `Komuta-Role: ${role}`,
    `Komuta-Instance: ${instance}`,
    `Komuta-Story: ${story}`,
    ...extra,
  ].join("\n");
}

function runScript(project, script) {
  const pkg = project.exists("package.json") ? project.json("package.json") : {};
  if (!pkg.scripts?.[script]) return null;
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const run = spawnSync(npm, ["run", "--silent", script], { cwd: project.root, stdio: "inherit" });
  return run.status === 0 ? null : `npm run ${script} failed`;
}

const CODE = /\.(?:[cm]?[jt]sx?)$/;
const FORMATTED = [
  [`${WORK}/stories/`, /^[^/]+\.md$/],
  [`${WORK}/ux/`, /^(?:[^/]+\/)*[^/]+\.md$/],
];
const isStoryFile = (path) =>
  FORMATTED.some(([dir, rest]) => path.startsWith(dir) && rest.test(path.slice(dir.length)));

function prettierBin(root) {
  try {
    const resolver = createRequire(join(root, "package.json"));
    const manifest = resolver.resolve("prettier/package.json");
    const { bin } = JSON.parse(readFileSync(manifest, "utf8"));
    const entry = typeof bin === "string" ? bin : bin?.prettier;
    return entry ? join(dirname(manifest), entry) : null;
  } catch {
    return null;
  }
}

export function formatStories(project, paths) {
  const files = paths.filter((p) => isStoryFile(p) && project.exists(p));
  if (!files.length) return [];
  const bin = prettierBin(project.root);
  if (!bin)
    return ["Prettier is not installed; run npm ci so story and design files can be formatted"];
  const run = spawnSync(process.execPath, [bin, "--write", ...files], {
    cwd: project.root,
    encoding: "utf8",
  });
  if (run.status === 0) return [];
  return [`Prettier could not format ${files.join(", ")}: ${(run.stderr || run.stdout).trim()}`];
}

export async function quickChecks(project, { role, data, staged, upgrade }) {
  const problems = validateProject(project)
    .problems.filter((p) => !(upgrade && p.code === HARNESS_DRIFT_CODE))
    .map((p) => `${p.file}: ${p.message}`);
  if (role === "orchestrator" || staged.some(isGenerated))
    for (const d of await check(project)) problems.push(`${d.path}: ${d.problem}`);
  if (staged.some((p) => CODE.test(p)))
    for (const script of ["lint", "typecheck"])
      if ((data.permissions?.exec ?? []).includes(script)) {
        const failure = runScript(project, script);
        if (failure) problems.push(failure);
      }
  return problems;
}

export async function commit(project, options) {
  const { role, story, message } = options;
  const instance = options.instance ?? role;
  if (!message?.trim()) throw new Error("a commit message is required (-m)");
  if (/^Komuta-[A-Za-z-]+:/m.test(message))
    throw new Error("write the message without Komuta- trailers; komuta-agents adds them");
  if (story !== "none" && !STORY_ID.test(story ?? ""))
    throw new Error("--story must be STORY-NNN or none");
  const data = roleOf(project, role, instance);
  return withLock(project.root, async () => {
    const root = project.root;
    git(root, ["reset", "-q"]);
    const paths = selectPaths(project, options, data);
    if (!paths.length)
      throw new Error(
        `nothing to commit inside the ${role} write area${story === "none" ? "" : ` and ${story} files`}`,
      );
    const formatting = formatStories(project, paths);
    if (formatting.length) return { committed: false, problems: formatting };
    git(root, ["add", "-A", "--", ...paths]);
    const problems = guardStaged(root, { role, instance, story, extra: options.extra }).map(
      (p) => p.message,
    );
    if (!problems.length)
      problems.push(
        ...(await quickChecks(project, { role, data, staged: paths, upgrade: options.upgrade })),
      );
    if (problems.length) {
      git(root, ["reset", "-q"]);
      return { committed: false, problems };
    }
    const body = `${message.trim()}\n\n${trailers({ role, instance, story, extra: options.extra })}\n`;
    const done = git(root, ["commit", "-q", "-F", "-"], { input: body, allowFail: true });
    if (done.status !== 0) {
      git(root, ["reset", "-q"]);
      return {
        committed: false,
        problems: [`git commit failed: ${(done.stderr || done.stdout).trim() || "no output"}`],
      };
    }
    return { committed: true, sha: revParse(root, "HEAD"), paths, problems: [] };
  });
}

export function storyBranches(root) {
  return lines(out(root, ["branch", "--list", "story/*", "--format=%(refname:short)"]));
}

export function branch(project, ids) {
  const root = project.root;
  if (!ids.length || !ids.every((id) => STORY_ID.test(id)))
    throw new Error("name one or more STORY-NNN");
  if (currentBranch(root) !== MAIN) throw new Error(`start story branches from ${MAIN}`);
  const open = storyBranches(root);
  if (open.length)
    throw new Error(`a story branch is already open (${open.join(", ")}); merge or park it first`);
  for (const id of ids) {
    const committed = showFile(root, "HEAD", `${WORK}/stories/${id}.md`);
    if (committed === null)
      throw new Error(`${id} is not committed on ${MAIN}; commit the story first`);
    const status = splitFrontmatter(committed).data?.status;
    if (status !== "ready")
      throw new Error(`${id} is ${status} on ${MAIN}; a story branch starts from a ready story`);
  }
  const name = ids.length === 1 ? `story/${ids[0].slice(6)}` : `story/batch-${ids[0].slice(6)}`;
  git(root, ["switch", "-q", "-c", name]);
  return name;
}

function branchStories(root, name) {
  const stories = new Set();
  for (const sha of lines(out(root, ["rev-list", `${MAIN}..${name}`]))) {
    const info = commitInfo(root, sha);
    if (info.parents.length > 1)
      throw new Error(
        `${name} holds a merge commit (${sha.slice(0, 12)}); story branches stay linear`,
      );
    const id = trailer(info, "Komuta-Story");
    if (id && id !== "none") stories.add(id);
  }
  return [...stories].sort();
}

function cleanTree(root, what) {
  if (statusPaths(root).length)
    throw new Error(`commit or move the uncommitted changes before ${what}`);
}

export function merge(project) {
  const root = project.root;
  const name = currentBranch(root);
  if (!STORY_BRANCH.test(name ?? "")) throw new Error("run merge on the story branch");
  cleanTree(root, "merging");
  const stories = branchStories(root, name);
  if (!stories.length) throw new Error(`${name} has no story commits`);
  for (const id of stories) {
    const status = splitFrontmatter(project.read(`${WORK}/stories/${id}.md`)).data?.status;
    if (status !== "done")
      throw new Error(`${id} is ${status}; merge only done stories (or park the branch)`);
  }
  git(root, ["switch", "-q", MAIN]);
  const message = `Merge ${stories.join(", ")}\n\nKomuta-Role: orchestrator\nKomuta-Instance: orchestrator\nKomuta-Story: none\nKomuta-Merge: ${stories.join(" ")}\n`;
  const result = git(root, ["merge", "--no-ff", "-q", "-m", message, name], { allowFail: true });
  if (result.status !== 0) {
    const conflict = out(root, ["diff", "--name-only", "--diff-filter=U"]).trim() !== "";
    git(root, ["merge", "--abort"], { allowFail: true });
    git(root, ["switch", "-q", name]);
    throw new Error(
      conflict
        ? `${name} does not merge cleanly into ${MAIN}; update the story on the branch and try again`
        : `git merge failed: ${(result.stderr || result.stdout).trim() || "no output"}`,
    );
  }
  git(root, ["branch", "-q", "-d", name]);
  return { stories, sha: revParse(root, "HEAD") };
}

export const parkedPath = (id) => `${WORK}/parked/${id}.patch`;

export async function park(project, id) {
  const root = project.root;
  if (!STORY_ID.test(id ?? "")) throw new Error("name the story to park (STORY-NNN)");
  const name = storyBranches(root).find((b) => b !== MAIN);
  if (!name) throw new Error("there is no story branch to park");
  if (currentBranch(root) === name) cleanTree(root, "parking");
  const held = branchStories(root, name);
  if (!held.includes(id))
    throw new Error(`${name} holds ${held.join(", ") || "no story commits"}, not ${id}`);
  const patch = out(root, ["format-patch", "--binary", "--stdout", `${MAIN}..${name}`]);
  if (!patch.trim()) throw new Error(`${name} has no commits to park`);
  git(root, ["switch", "-q", MAIN]);
  project.write(parkedPath(id), patch);
  const result = await commit(project, {
    role: "orchestrator",
    instance: "orchestrator",
    story: id,
    message: `Park ${id}`,
    change: { file: parkedPath(id) },
    extra: ["Komuta-Change: park"],
  });
  if (!result.committed) {
    rmSync(project.path(parkedPath(id)), { force: true });
    git(root, ["switch", "-q", name]);
    return result;
  }
  git(root, ["branch", "-q", "-D", name]);
  return { ...result, branch: name };
}

export async function unpark(project, id) {
  const root = project.root;
  const file = parkedPath(id);
  if (currentBranch(root) !== MAIN) throw new Error(`unpark from ${MAIN}`);
  if (!project.exists(file)) throw new Error(`${file} does not exist`);
  cleanTree(root, "unparking");
  const name = branch(project, [id]);
  const applied = git(root, ["am", "-3", "-q", "--keep-cr"], {
    input: project.read(file),
    allowFail: true,
  });
  if (applied.status !== 0) {
    git(root, ["am", "--abort"], { allowFail: true });
    git(root, ["switch", "-q", MAIN]);
    git(root, ["branch", "-q", "-D", name]);
    return {
      committed: false,
      problems: [
        `${file} no longer applies to ${MAIN}; block ${id} (blocked-reason: the parked patch no longer applies) and redo the work on ${MAIN}`,
      ],
    };
  }
  project.remove(file);
  return commit(project, {
    role: "orchestrator",
    instance: "orchestrator",
    story: id,
    message: `Unpark ${id}`,
    change: { file },
    extra: ["Komuta-Change: unpark"],
  });
}

export function rangeBase(root, explicit) {
  if (explicit) return explicit;
  return guardedBase(root);
}

export function trustsPullRequestMerges(env = process.env) {
  return (
    env.GITHUB_ACTIONS === "true" &&
    env.GITHUB_EVENT_NAME === "push" &&
    env.GITHUB_REF === `refs/heads/${MAIN}`
  );
}

export function guard(project, { range, record = false } = {}) {
  const root = project.root;
  if (record && range)
    throw new Error("--record moves the guarded base; run guard --record without --range");
  const [base, head] = range ? range.split("..") : [rangeBase(root), "HEAD"];
  const result = guardRange(root, base || null, head || "HEAD", {
    trustPullRequestMerges: !record && trustsPullRequestMerges(),
  });
  if (record && !result.problems.length && (head || "HEAD") === "HEAD") {
    const sha = lastOwnCommit(root, "HEAD", result.commits);
    if (sha) recordGuarded(root, sha);
  }
  return { base: base || null, head: head || "HEAD", ...result };
}

export function unsavedCount(root) {
  const saved = lastCheckpoint(root, "HEAD");
  if (!saved) return Number(out(root, ["rev-list", "--count", "HEAD"]).trim());
  return Number(out(root, ["rev-list", "--count", `${saved}..HEAD`]).trim());
}

export function vcsStatus(project) {
  const root = project.root;
  const unsaved = unsavedCount(root);
  return {
    branch: currentBranch(root),
    storyBranches: storyBranches(root),
    guarded: guardedBase(root),
    unsaved,
    saveWarning: unsaved >= SAVE_LIMIT ? "over" : unsaved >= SAVE_WARN ? "near" : null,
    uncommitted: statusPaths(root),
    locked: existsSync(join(gitDir(root), "komuta-agents.lock")),
  };
}

export function diffOwners(project) {
  const roles = project.roles().filter((d) => d.data?.id);
  const stories = project
    .stories()
    .filter((d) => d.data?.id && !["done", "cancelled"].includes(d.data.status));
  return statusPaths(project.root).map((path) => ({
    path,
    roles: isGenerated(path)
      ? ["orchestrator"]
      : roles
          .filter((d) => matchesAny(path, d.data.permissions?.write ?? []))
          .map((d) => d.data.id),
    stories: stories
      .filter((d) => matchesAny(path, d.data.files ?? []) || d.file === path)
      .map((d) => d.data.id),
  }));
}

function scrubPaths(problems) {
  return [...new Set(problems.filter((p) => p.secret && p.file).map((p) => p.file))];
}

export function scrubFloor(root) {
  const candidates = [guardedBase(root), lastCheckpoint(root, "HEAD")].filter(Boolean);
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => (isAncestor(root, a, b) ? b : a));
}

export function scrub(project, sha, { confirm = false } = {}) {
  const root = project.root;
  if (!confirm)
    throw new Error("scrub rewrites unsaved local commits; a person confirms it with --confirm");
  const target = revParse(root, sha);
  if (!target) throw new Error(`${sha} is not a commit`);
  const floor = scrubFloor(root);
  if (!floor) throw new Error("no saved commit found to scrub from");
  if (target === floor || !isAncestor(root, floor, target))
    throw new Error(
      `${sha.slice(0, 12)} is at or before the last saved or guarded commit ${floor.slice(0, 12)}; it may already be on GitHub, so rotate the secret instead`,
    );
  if (!isAncestor(root, target, "HEAD")) throw new Error(`${sha} is not in the current history`);
  const branchName = currentBranch(root);
  if (!branchName) throw new Error("scrub needs a checked-out branch");
  const paths = scrubPaths(
    guardRange(root, floor, "HEAD").problems.filter(
      (p) => p.sha === target || isAncestor(root, target, p.sha),
    ),
  );
  if (!paths.length) throw new Error(`no secret finding in ${sha.slice(0, 12)} or after it`);
  const mapping = new Map();
  const index = join(gitDir(root), "komuta-agents", "scrub.index");
  mkdirSync(dirname(index), { recursive: true });
  const env = { GIT_INDEX_FILE: index };
  const source = commitInfo(root, target).parents[0];
  for (const commitSha of lines(
    out(root, ["rev-list", "--topo-order", "--reverse", `${floor}..HEAD`]),
  )) {
    git(root, ["read-tree", commitSha], { env });
    for (const path of isAncestor(root, target, commitSha) ? paths : []) {
      const entry = out(root, ["ls-tree", "-z", source, "--", path]).split("\0")[0];
      if (entry) {
        const [meta] = entry.split("\t");
        const [mode, , blob] = meta.split(" ");
        git(root, ["update-index", "--cacheinfo", `${mode},${blob},${path}`], { env });
      } else git(root, ["update-index", "--force-remove", "--", path], { env });
    }
    const tree = out(root, ["write-tree"], { env }).trim();
    const meta = out(root, [
      "show",
      "-s",
      "--format=%an%x00%ae%x00%ad",
      "--date=raw",
      commitSha,
    ]).split("\0");
    const info = commitInfo(root, commitSha);
    const parents = info.parents.flatMap((p) => ["-p", mapping.get(p) ?? p]);
    const next = out(root, ["commit-tree", tree, ...parents, "-F", "-"], {
      input: `${info.message}\n`,
      env: { GIT_AUTHOR_NAME: meta[0], GIT_AUTHOR_EMAIL: meta[1], GIT_AUTHOR_DATE: meta[2].trim() },
    }).trim();
    mapping.set(commitSha, next);
  }
  rmSync(index, { force: true });
  const head = mapping.get(revParse(root, "HEAD"));
  git(root, ["update-ref", `refs/heads/${branchName}`, head]);
  git(root, ["reset", "-q"]);
  return { head, paths, rewritten: mapping.size };
}

export { SANDBOX_MARKERS };

export function hooksInstall(project, { markers = SANDBOX_MARKERS } = {}) {
  if (insideSandbox(markers))
    throw new Error(
      "inside a Komuta sandbox commits go through komuta-agents commit; hooks are not installed",
    );
  const hooks = out(project.root, ["rev-parse", "--git-path", "hooks"]).trim();
  const file = join(resolve(project.root, hooks), "commit-msg");
  if (existsSync(file)) throw new Error(`${file} already exists; add the guard call to it by hand`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    '#!/bin/sh\nexec node .komuta/harness/bin/komuta-agents guard --message "$1"\n',
    { mode: 0o755 },
  );
  return file;
}

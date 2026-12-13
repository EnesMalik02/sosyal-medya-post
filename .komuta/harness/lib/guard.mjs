import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  addedLines,
  changedFiles,
  CHECKPOINT_EMAIL,
  commitInfo,
  currentBranch,
  EMPTY_TREE,
  git,
  isAncestor,
  lines,
  listTree,
  out,
  revParse,
  showFile,
  TEMPLATE_EMAIL,
  trailer,
  UPDATE_SUBJECT,
} from "./git.mjs";
import { isGenerated, isSecretPath, protectedRule, scanSecrets } from "./policy.mjs";
import { HARNESS, Project, TEAM, WORK } from "./project.mjs";
import { specOwner } from "./roles.mjs";
import { validate as validateSchema } from "./schema.mjs";
import { checkStoryChange, storyContext } from "./story-rules.mjs";
import { matchesAny, splitFrontmatter } from "./text.mjs";
import { DEFAULT_SOURCE } from "./upgrade.mjs";
import { parse } from "./yaml.mjs";

export const GUARDED = "komuta-agents/guarded";
const MAIN_BRANCH = "main";
const STORY_FILE = /^\.komuta\/work\/stories\/(STORY-[0-9]{3,})\.md$/;
const STORY_ID = /^STORY-[0-9]{3,}$/;
const NEEDS_STORY = new Set(["dev-notes", "review", "security", "qa-results"]);
export const UPGRADE_PATHS = [`${HARNESS}/**`, `${TEAM}/generated.json`, `${TEAM}/agents/**`];
const parkedFile = (id) => `${WORK}/parked/${id}.patch`;
const VERIFIED_UPGRADE = ["lib/**", "bin/**", "adapters/**", "schemas/**", "ci/**"].map(
  (glob) => `${HARNESS}/${glob}`,
);

function sourceFiles(dir, prefix = "") {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? sourceFiles(dir, rel) : [rel];
  });
}

function harnessBlobs(root, rev) {
  const text = rev
    ? out(root, ["ls-tree", "-r", rev, "--", HARNESS])
    : out(root, ["ls-files", "-s", "--", HARNESS]);
  return new Map(
    lines(text).map((line) => {
      const [meta, path] = line.split("\t");
      const parts = meta.split(" ");
      return [path, rev ? parts[2] : parts[1]];
    }),
  );
}

export function matchesSource(root, rev, source = DEFAULT_SOURCE) {
  if (!existsSync(source)) return false;
  const files = sourceFiles(source);
  const input = `${files.map((f) => join(source, f)).join("\n")}\n`;
  const hashes = lines(out(root, ["hash-object", "--stdin-paths"], { input }));
  const want = new Map(files.map((f, i) => [`${HARNESS}/${f}`, hashes[i]]));
  const have = harnessBlobs(root, rev);
  if (want.size !== have.size) return false;
  for (const [path, hash] of want) if (have.get(path) !== hash) return false;
  return true;
}

export function cleanMerge(root, info) {
  const run = git(root, ["merge-tree", "--write-tree", info.parents[0], info.parents[1]], {
    allowFail: true,
  });
  if (run.status !== 0) return false;
  return run.stdout.split("\n")[0].trim() === out(root, ["rev-parse", `${info.sha}^{tree}`]).trim();
}

export class Revision extends Project {
  constructor(root, rev) {
    super(root);
    this.rev = rev;
    this.files = rev ? listTree(root, rev, ".") : [];
    this.fileSet = new Set(this.files);
  }

  exists(rel) {
    return this.fileSet.has(rel) || this.files.some((f) => f.startsWith(`${rel}/`));
  }

  read(rel) {
    const text = this.rev ? showFile(this.root, this.rev, rel) : null;
    if (text === null) throw new Error(`${rel} does not exist in ${this.rev ?? "the empty tree"}`);
    return text;
  }

  list(rel, { recursive = false, dirs = false } = {}) {
    const prefix = `${rel}/`;
    const inside = this.files
      .filter((f) => f.startsWith(prefix))
      .map((f) => f.slice(prefix.length));
    const out = new Set();
    for (const tail of inside) {
      const parts = tail.split("/");
      if (dirs) {
        const limit = recursive ? parts.length - 1 : Math.min(1, parts.length - 1);
        for (let i = 1; i <= limit; i += 1) out.add(prefix + parts.slice(0, i).join("/"));
      } else if (recursive || parts.length === 1) out.add(prefix + tail);
    }
    return [...out].sort();
  }
}

export function rulesAt(project) {
  const safe = (action, fallback) => {
    try {
      return action();
    } catch {
      return fallback;
    }
  };
  const roles = new Map(
    safe(() => project.roles(), [])
      .filter((doc) => doc.data?.id)
      .map((doc) => [doc.data.id, doc.data]),
  );
  const team = safe(() => project.team(), null);
  const instances = new Map(
    (team?.roles ?? []).flatMap((role) => role.instances.map((i) => [i.name, role.id])),
  );
  const policy = safe(() => project.yaml(`${HARNESS}/policies/base.yaml`), {}) ?? {};
  const storySchema = safe(() => project.schema("story"), null);
  return { roles, team, instances, policy, storySchema };
}

const PLANNING_SECTIONS = new Set(["spec", "none"]);
const PR_MERGE = /^Merge pull request #\d+ from (\S+)/;
export const SAVE_BRANCH = /^komuta\//;

export function isSaveBranch(name) {
  return SAVE_BRANCH.test(String(name ?? "").replace(/^refs\/heads\//, ""));
}

function pullRequestBranch(subject) {
  const from = PR_MERGE.exec(subject)?.[1] ?? "";
  return from.slice(from.indexOf("/") + 1);
}

export function mayCommitOnMain(rules, actor, story) {
  if (story !== "none") return false;
  if (actor.role === "orchestrator" || actor.role === specOwner(rules.team)) return true;
  return PLANNING_SECTIONS.has(rules.roles.get(actor.role)?.["story-section"]);
}

const MAIN_RULE =
  "role commits reach main only through a Komuta-Merge; on main only planning roles commit, with Komuta-Story: none";

function mainProblems(rules, actor, story, files) {
  if (!mayCommitOnMain(rules, actor, story))
    return [{ message: MAIN_RULE, secret: false, file: null }];
  if (actor.role === "orchestrator") return [];
  return files
    .filter((f) => !f.path.startsWith(`${WORK}/`))
    .map((f) => ({
      message: `${f.path}: on main a planning role writes only under ${WORK}/; code goes through a story`,
      secret: false,
      file: f.path,
    }));
}

const listed = (value) => (Array.isArray(value) ? value : []);

export function policyRelaxations(before, after) {
  const found = [];
  const gone = (key, id = (x) => JSON.stringify(x)) => {
    const kept = new Set(listed(after?.[key]).map(id));
    for (const item of listed(before?.[key]))
      if (!kept.has(id(item))) found.push(`${key} lost ${id(item)}`);
  };
  gone("secret-files");
  gone("protected", (x) => x?.glob);
  gone("protected-text", (x) => `${x?.file}:${x?.text}`);
  gone("commands");
  gone("gates");
  const allowed = new Set(listed(before?.["secret-allow"]));
  for (const glob of listed(after?.["secret-allow"]))
    if (!allowed.has(glob)) found.push(`secret-allow gained ${JSON.stringify(glob)}`);
  const limit = (p) => (typeof p?.["max-deletions"] === "number" ? p["max-deletions"] : 20);
  if (limit(after) > limit(before))
    found.push(`max-deletions rose from ${limit(before)} to ${limit(after)}`);
  return found;
}

export function roleRelaxations(before, after) {
  const found = [];
  for (const [id, next] of after) {
    const prev = before.get(id);
    if (!prev) {
      found.push(`role ${id} was added`);
      continue;
    }
    for (const key of ["read", "write", "exec"]) {
      const had = new Set(listed(prev.permissions?.[key]));
      for (const value of listed(next.permissions?.[key]))
        if (!had.has(value)) found.push(`role ${id} ${key} gained ${JSON.stringify(value)}`);
    }
    if (next.permissions?.network === true && prev.permissions?.network !== true)
      found.push(`role ${id} gained network`);
    if (next["story-section"] !== prev["story-section"])
      found.push(`role ${id} story-section changed`);
  }
  return found;
}

function relaxationProblems(role, before, after) {
  if (role === "human") return [];
  const found = [
    ...policyRelaxations(before.policy, after.policy),
    ...roleRelaxations(before.roles, after.roles),
  ];
  return found.length
    ? [
        `this harness upgrade relaxes the policy or role permissions (${found.join("; ")}); a person commits a relaxation with Komuta-Role: human`,
      ]
    : [];
}

function storyData(text) {
  return text === null ? null : (splitFrontmatter(text).data ?? null);
}

export function basePolicy(rules, files, added, { allowHarness = false } = {}) {
  const problems = [];
  const push = (message, secret = false, file = null) => problems.push({ message, secret, file });
  let deletions = 0;
  for (const change of files) {
    if (change.status === "D") deletions += 1;
    const paths = change.status === "D" ? [] : [change.path];
    if (change.status === "R" && isSecretPath(change.oldPath, rules.policy))
      paths.push(change.path);
    for (const path of paths) {
      if (isSecretPath(path, rules.policy))
        push(`${path} is a secret file and may not be committed`, true, path);
    }
    for (const path of [change.path, change.oldPath].filter(Boolean)) {
      const rule = protectedRule(path, rules.policy);
      if (rule && !(allowHarness && path.startsWith(`${HARNESS}/`)))
        push(`${path} is protected: ${rule.because}`, false, path);
    }
  }
  const limit = rules.policy["max-deletions"] ?? 20;
  if (deletions > limit) push(`${deletions} files deleted; the limit is ${limit} per commit`);
  for (const finding of scanSecrets(added))
    push(
      `${finding.file}:${finding.line} looks like a ${finding.id}; the value is not shown`,
      true,
      finding.file,
    );
  return problems;
}

function storyOf(change) {
  return STORY_FILE.exec(change.path)?.[1] ?? null;
}

export function roleProblems(rules, actor, storyId, files, read) {
  const problems = [];
  const add = (message, file = null) => problems.push({ message, secret: false, file });
  const role = rules.roles.get(actor.role);
  if (!role) return [{ message: `unknown role "${actor.role}"`, secret: false, file: null }];
  if (rules.team) {
    if (rules.instances.get(actor.instance) !== actor.role)
      add(`instance "${actor.instance}" is not a ${actor.role} in team.yaml`);
  } else if (actor.role !== "orchestrator")
    add("before a team exists only the orchestrator commits");
  if (storyId === null) add("Komuta-Story is missing");
  else if (storyId === "none" && NEEDS_STORY.has(role["story-section"]))
    add(`${actor.role} commits always belong to a story`);
  else if (storyId !== "none" && !STORY_ID.test(storyId))
    add(`Komuta-Story "${storyId}" is not STORY-NNN or none`);
  const story =
    storyId && storyId !== "none" ? storyData(read.after(`${WORK}/stories/${storyId}.md`)) : null;
  if (storyId && storyId !== "none" && !story) add(`${storyId} does not exist`);
  const teamFile = `${TEAM}/team.yaml`;
  if (files.some((f) => f.path === teamFile && f.status !== "D")) {
    const recorded = recordedHarness(read.after(teamFile));
    const version = (read.after(`${HARNESS}/VERSION`) ?? "").trim();
    if (recorded !== version)
      add(`${teamFile} must record harness ${version}; run team compose or rescale`, teamFile);
  }
  const planning = ["orchestrator", "planner", "product-analyst"].includes(actor.role);
  const ctx = storyContext(
    rules.team,
    (id) => storyData(read.after(`${WORK}/stories/${id}.md`))?.status,
    rules.roles,
  );
  for (const change of files) {
    for (const path of [change.path, change.oldPath].filter(Boolean)) {
      if (isGenerated(path)) {
        if (actor.role !== "orchestrator")
          add(`${path} is generated; only the orchestrator commits it`, path);
        continue;
      }
      if (!matchesAny(path, role.permissions?.write ?? []))
        add(`${path} is outside the ${actor.role} write area`, path);
      if (story && !STORY_FILE.test(path) && !matchesAny(path, story.files ?? []))
        add(`${path} is not in ${storyId} files`, path);
    }
    const id = storyOf(change);
    if (!id) continue;
    if (change.status !== "D" && rules.storySchema) {
      const schemaErrors = validateSchema(
        rules.storySchema,
        storyData(read.after(change.path)) ?? {},
      );
      for (const error of schemaErrors) add(`${id}: ${error.path} ${error.message}`, change.path);
      if (schemaErrors.length) continue;
    }
    if (id !== storyId && !planning) add(`${change.path} belongs to another story`, change.path);
    const beforePath = change.oldPath ?? change.path;
    for (const message of checkStoryChange({
      actor,
      ctx,
      beforeText: read.before(beforePath),
      afterText: change.status === "D" ? null : read.after(change.path),
    }))
      add(`${id}: ${message}`, change.path);
  }
  return problems;
}

function recordedHarness(text) {
  try {
    const value = parse(text ?? "")?.harness;
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}

function special(info, files, rules, next, verify = () => false) {
  const change = trailer(info, "Komuta-Change");
  const role = trailer(info, "Komuta-Role");
  const story = trailer(info, "Komuta-Story");
  if (change === "harness-upgrade") {
    const outside = files.filter((f) => !matchesAny(f.path, UPGRADE_PATHS) && !isGenerated(f.path));
    const code = files.some((f) => matchesAny(f.path, VERIFIED_UPGRADE));
    const unverified = role !== "human" && code && !verify();
    return {
      handled: true,
      allowHarness: true,
      problems: [
        ...(["orchestrator", "human"].includes(role)
          ? []
          : ["a harness upgrade is committed by the orchestrator or a person"]),
        ...outside.map((f) => `${f.path} is not part of a harness upgrade`),
        ...relaxationProblems(role, rules, next()),
        ...(unverified
          ? [
              {
                message: info.sha
                  ? `this harness upgrade changes harness code that does not match the sandbox template at ${DEFAULT_SOURCE}; a person acknowledges it with Komuta-Role: human and Komuta-Ack: ${info.sha.slice(0, 12)}`
                  : `this harness upgrade changes harness code that does not match the sandbox template at ${DEFAULT_SOURCE}; outside the sandbox a person commits it with Komuta-Role: human`,
                ack: Boolean(info.sha),
              },
            ]
          : []),
      ],
    };
  }
  if (change === "park" || change === "unpark") {
    const file = parkedFile(story);
    const expected = change === "park" ? "A" : "D";
    const ok = files.length === 1 && files[0].path === file && files[0].status === expected;
    return {
      handled: true,
      problems: [
        ...(role === "orchestrator" ? [] : [`${change} is an orchestrator commit`]),
        ...(ok
          ? []
          : [`a ${change} commit only ${change === "park" ? "adds" : "deletes"} ${file}`]),
      ],
    };
  }
  return { handled: false, rules };
}

function reader(root, before, after) {
  return {
    before: (path) => (before ? showFile(root, before, path) : null),
    after: (path) => showFile(root, after, path),
  };
}

function patchId(root, from, to) {
  const diff = out(root, ["diff", "--binary", "--no-ext-diff", "--no-textconv", from, to]);
  return out(root, ["patch-id", "--stable"], { input: diff }).split(" ")[0];
}

function classify(info, root) {
  const platform = info.author === CHECKPOINT_EMAIL && info.committer === CHECKPOINT_EMAIL;
  if (!info.parents.length && info.author === TEMPLATE_EMAIL) return "template";
  if (platform && info.parents.length === 2 && info.subject === UPDATE_SUBJECT) return "update";
  if (platform && info.parents.length === 1)
    return out(root, ["diff", "--name-only", info.parents[0], info.sha]).trim()
      ? "snapshot"
      : "checkpoint";
  if (info.parents.length > 1) {
    if (trailer(info, "Komuta-Merge")) return "merge";
    return PR_MERGE.test(info.subject) ? "pr-merge" : "foreign-merge";
  }
  if (trailer(info, "Komuta-Role") === "human") return "human";
  if (trailer(info, "Komuta-Role")) return "role";
  return "untrailered";
}

function unowned(rules, files) {
  return files
    .map((f) => f.path)
    .filter(
      (path) =>
        !isGenerated(path) &&
        ![...rules.roles.values()].some((role) => matchesAny(path, role.permissions?.write ?? [])),
    );
}

function commitProblems(root, info, kind, { onMain }) {
  const parent = info.parents[0] ?? null;
  const from = parent ?? EMPTY_TREE;
  const rules = rulesAt(new Revision(root, parent));
  const files = changedFiles(root, from, info.sha);
  const added = addedLines(root, from, info.sha);
  const read = reader(root, parent, info.sha);
  const messages = (list) =>
    list.map((item) =>
      typeof item === "string"
        ? { message: item, secret: false, file: null }
        : { secret: false, file: null, ...item },
    );
  if (kind === "template" || kind === "checkpoint") return [];
  if (kind === "orphan")
    return messages(["a parentless commit inside a merge is not the project's template"]);
  if (kind === "update" || kind === "pr-merge" || kind === "sync-merge") {
    const own = new Set(changedFiles(root, info.parents[1], info.sha).map((f) => f.path));
    const filtered = files.filter((f) => own.has(f.path));
    const lineMap = new Map([...added].filter(([file]) => own.has(file)));
    return basePolicy(rules, filtered, lineMap);
  }
  if (kind === "snapshot")
    return [
      ...basePolicy(rules, files, added),
      ...unowned(rules, files).map((path) => ({
        message: `${path} was saved outside any role's write area; a person acknowledges it with Komuta-Role: human and Komuta-Ack: ${info.sha.slice(0, 12)}`,
        secret: false,
        file: path,
        ack: true,
      })),
    ];
  if (kind === "human")
    return basePolicy(rules, files, added, { allowHarness: true }).filter((p) => p.secret);
  if (kind === "untrailered")
    return [...basePolicy(rules, files, added), ...messages(["commit has no Komuta-Role trailer"])];
  if (kind === "foreign-merge") return messages(["merge commit without Komuta-Merge"]);
  if (kind === "merge") return mergeProblems(root, info);
  if (trailer(info, "Komuta-Revert"))
    return basePolicy(rules, files, added, { allowHarness: true });
  const extra = special(
    info,
    files,
    rules,
    () => rulesAt(new Revision(root, info.sha)),
    () => matchesSource(root, info.sha),
  );
  const base = basePolicy(rules, files, added, { allowHarness: Boolean(extra.allowHarness) });
  if (extra.handled) return [...base, ...messages(extra.problems)];
  const actor = {
    role: trailer(info, "Komuta-Role"),
    instance: trailer(info, "Komuta-Instance") ?? trailer(info, "Komuta-Role"),
  };
  const story = trailer(info, "Komuta-Story");
  const problems = [...base, ...roleProblems(rules, actor, story, files, read)];
  if (onMain) problems.push(...mainProblems(rules, actor, story, files));
  return problems;
}

function mergeProblems(root, info) {
  const [main, branch] = info.parents;
  const stories = (info.trailers.get("Komuta-Merge") ?? [])
    .flatMap((v) => v.split(/[\s,]+/))
    .filter(Boolean);
  const problems = [];
  const add = (message) => problems.push({ message, secret: false, file: null });
  for (const id of stories) {
    const status = storyData(showFile(root, info.sha, `${WORK}/stories/${id}.md`))?.status;
    if (status !== "done") add(`${id} is ${status ?? "missing"}; only done stories are merged`);
  }
  if (trailer(info, "Komuta-Role") !== "orchestrator") add("story merges are orchestrator commits");
  if (git(root, ["merge-base", main, branch], { allowFail: true }).status !== 0)
    add("the merged branch shares no history with the branch it is merged into");
  const both = new Set(changedFiles(root, main, info.sha).map((f) => f.path));
  for (const f of changedFiles(root, branch, info.sha))
    if (both.has(f.path))
      add(`${f.path} differs from both parents; the merge added its own change`);
  return problems;
}

export function branchCommits(root, info) {
  return lines(out(root, ["rev-list", "--reverse", `${info.parents[0]}..${info.parents[1]}`]));
}

function mainLine(root) {
  if (!revParse(root, "refs/heads/main")) return null;
  return new Set(lines(out(root, ["rev-list", "--first-parent", "refs/heads/main"])));
}

function pullRequestCommits(root, info) {
  return lines(
    out(root, [
      "rev-list",
      "--first-parent",
      "--reverse",
      `${info.parents[0]}..${info.parents[1]}`,
    ]),
  );
}

export function guardRange(root, base, head, { trustPullRequestMerges = false } = {}) {
  const chain = lines(
    out(root, ["rev-list", "--first-parent", "--reverse", base ? `${base}..${head}` : head]),
  );
  const main = mainLine(root);
  const results = [];
  const reverted = new Map();
  const acks = new Set();
  const baseSha = base ? revParse(root, base) : null;
  const visit = (sha, onMain, mainTip = baseSha, nested = false) => {
    const info = commitInfo(root, sha);
    let kind = classify(info, root);
    if (kind === "template" && nested) kind = "orphan";
    if (kind === "pr-merge" && (!trustPullRequestMerges || nested)) kind = "foreign-merge";
    if (
      kind === "foreign-merge" &&
      mainTip &&
      isAncestor(root, info.parents[1], mainTip) &&
      cleanMerge(root, info)
    )
      kind = "sync-merge";
    let found;
    try {
      found = commitProblems(root, info, kind, { onMain });
    } catch (error) {
      found = [{ message: `could not be checked: ${error.message}`, secret: true, file: null }];
    }
    const problems = found.map((p) => ({ ...p, sha }));
    results.push({ sha, kind, subject: info.subject, problems });
    const target = trailer(info, "Komuta-Revert");
    if (target) {
      const full = revParse(root, target);
      if (full && patchId(root, `${full}^`, full) === patchId(root, sha, `${sha}^`))
        reverted.set(full, sha);
      else
        problems.push({
          sha,
          message: `Komuta-Revert ${target} is not an exact revert`,
          secret: false,
          file: null,
        });
    }
    for (const value of kind === "human" ? (info.trailers.get("Komuta-Ack") ?? []) : [])
      acks.add(value);
    if (kind === "merge")
      for (const inner of branchCommits(root, info)) {
        const innerInfo = commitInfo(root, inner);
        const innerKind = classify(innerInfo, root);
        if (innerInfo.parents.length > 1) {
          results.push({
            sha: inner,
            kind: innerKind,
            subject: innerInfo.subject,
            problems: [
              {
                sha: inner,
                message: "story branches hold no merge commits",
                secret: false,
                file: null,
              },
            ],
          });
          continue;
        }
        visit(inner, false, baseSha, true);
      }
    if (kind === "pr-merge")
      for (const inner of pullRequestCommits(root, info))
        visit(inner, isSaveBranch(pullRequestBranch(info.subject)), info.parents[0], true);
  };
  for (const sha of chain) visit(sha, main ? main.has(sha) : true);
  const problems = [];
  for (const result of results)
    for (const problem of result.problems) {
      if (!problem.secret && reverted.has(result.sha)) continue;
      if (problem.ack && [...acks].some((a) => a.length >= 12 && result.sha.startsWith(a)))
        continue;
      problems.push(problem);
    }
  return { commits: results, problems };
}

export function guardStaged(root, { role, instance, story, extra: trailerLines = [] }) {
  const head = revParse(root, "HEAD");
  const rules = rulesAt(head ? new Revision(root, head) : new Project(root));
  const from = head ?? EMPTY_TREE;
  const files = changedFiles(root, from);
  const added = addedLines(root, from);
  const read = {
    before: (path) => (head ? showFile(root, head, path) : null),
    after: (path) => showFile(root, "", path),
  };
  const info = {
    trailers: new Map([
      ["Komuta-Role", [role]],
      ["Komuta-Story", [story]],
    ]),
  };
  for (const line of trailerLines) {
    const [key, ...value] = line.split(":");
    info.trailers.set(key.trim(), [value.join(":").trim()]);
  }
  const extra = special(
    info,
    files,
    rules,
    () => rulesAt(new Project(root)),
    () => matchesSource(root, null),
  );
  if (extra.handled)
    return [
      ...basePolicy(rules, files, added, { allowHarness: Boolean(extra.allowHarness) }),
      ...extra.problems.map((item) => ({
        message: typeof item === "string" ? item : item.message,
        secret: false,
        file: null,
      })),
    ];
  const branchName = head ? currentBranch(root) : MAIN_BRANCH;
  const onMain = branchName === MAIN_BRANCH || !revParse(root, `refs/heads/${MAIN_BRANCH}`);
  return [
    ...basePolicy(rules, files, added),
    ...roleProblems(rules, { role, instance }, story, files, read),
    ...(onMain ? mainProblems(rules, { role }, story, files) : []),
  ];
}

const guardedFile = (root) => join(out(root, ["rev-parse", "--absolute-git-dir"]).trim(), GUARDED);

export function guardedBase(root) {
  let sha = null;
  try {
    sha = readFileSync(guardedFile(root), "utf8").trim();
  } catch {
    sha = null;
  }
  if (sha && revParse(root, sha) && isAncestor(root, sha, "HEAD")) return sha;
  return null;
}

const PLATFORM = new Set(["template", "checkpoint", "snapshot", "update"]);

export function lastOwnCommit(root, head, results) {
  const main = new Set(lines(out(root, ["rev-list", "--first-parent", head])));
  return [...results].reverse().find((r) => main.has(r.sha) && !PLATFORM.has(r.kind))?.sha ?? null;
}

export function lastCheckpoint(root, head) {
  for (const sha of lines(out(root, ["rev-list", "--first-parent", head]))) {
    const info = commitInfo(root, sha);
    if (info.author === CHECKPOINT_EMAIL || info.author === TEMPLATE_EMAIL) return sha;
  }
  return null;
}

export function recordGuarded(root, sha) {
  const file = guardedFile(root);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${sha}\n`);
}

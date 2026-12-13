import { spawnSync } from "node:child_process";

export const TEMPLATE_EMAIL = "sandbox@komuta.invalid";
export const CHECKPOINT_EMAIL = "checkpoint@komuta.invalid";
export const UPDATE_SUBJECT = "Update from GitHub main";

export class GitError extends Error {}

export function git(root, args, { input, allowFail = false, env } = {}) {
  const result = spawnSync("git", ["-c", "core.quotePath=false", ...args], {
    cwd: root,
    input,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...env },
  });
  if (result.error) throw new GitError(`git ${args[0]}: ${result.error.message}`);
  if (result.status !== 0 && !allowFail)
    throw new GitError(`git ${args.join(" ")} failed: ${result.stderr.trim().split("\n")[0]}`);
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

export const out = (root, args, options) => git(root, args, options).stdout;
export const lines = (text) => text.split("\n").filter(Boolean);

export function revParse(root, rev) {
  const result = git(root, ["rev-parse", "--verify", "--quiet", `${rev}^{commit}`], {
    allowFail: true,
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

export function isAncestor(root, a, b) {
  return git(root, ["merge-base", "--is-ancestor", a, b], { allowFail: true }).status === 0;
}

export function currentBranch(root) {
  const result = git(root, ["symbolic-ref", "--quiet", "--short", "HEAD"], { allowFail: true });
  return result.status === 0 ? result.stdout.trim() : null;
}

const FIELDS = ["%H", "%P", "%ae", "%ce", "%s", "%B"].join("%x1f");

export function commitInfo(root, sha) {
  const [hash, parents, author, committer, subject, body] = out(root, [
    "show",
    "-s",
    `--format=${FIELDS}`,
    sha,
  ]).split("\x1f");
  return {
    sha: hash,
    parents: parents.split(" ").filter(Boolean),
    author,
    committer,
    subject,
    message: body.replace(/\n+$/, ""),
    trailers: parseTrailers(body),
  };
}

const TRAILER = /^([A-Za-z][A-Za-z0-9-]*):\s*(.+?)\s*$/;

export function parseTrailers(message) {
  const paragraphs = message.trim().split(/\n\s*\n/);
  const last = paragraphs.length > 1 ? paragraphs.at(-1) : "";
  const trailers = new Map();
  for (const line of last.split("\n")) {
    const match = TRAILER.exec(line);
    if (!match) continue;
    if (!trailers.has(match[1])) trailers.set(match[1], []);
    trailers.get(match[1]).push(match[2]);
  }
  return trailers;
}

export const trailer = (info, key) => info.trailers.get(key)?.[0] ?? null;

function parseNameStatus(text) {
  const parts = text.split("\0").filter((part) => part !== "");
  const changes = [];
  for (let i = 0; i < parts.length;) {
    const status = parts[i];
    const kind = status[0];
    if (kind === "R" || kind === "C") {
      changes.push({ status: kind, oldPath: parts[i + 1], path: parts[i + 2] });
      i += 3;
    } else {
      changes.push({ status: kind, path: parts[i + 1] });
      i += 2;
    }
  }
  return changes;
}

export function changedFiles(root, from, to) {
  const range = to ? [from, to] : ["--cached", from];
  return parseNameStatus(out(root, ["diff", "--name-status", "-z", "-M", ...range]));
}

export function addedLines(root, from, to) {
  const range = to ? [from, to] : ["--cached", from];
  const added = new Map();
  let file = null;
  let line = 0;
  let header = false;
  const diff = out(root, [
    "-c",
    "core.quotePath=false",
    "diff",
    "-U0",
    "--no-color",
    "--text",
    "--no-ext-diff",
    "--no-textconv",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    "-M",
    ...range,
  ]);
  for (const text of diff.split("\n")) {
    if (text.startsWith("diff --git ")) {
      header = true;
      file = null;
      continue;
    }
    if (header) {
      if (text.startsWith("+++ ")) file = text === "+++ /dev/null" ? null : text.slice(6);
      if (!text.startsWith("@@")) continue;
      header = false;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (file && text.startsWith("+")) {
      if (!added.has(file)) added.set(file, []);
      added.get(file).push({ line, text: text.slice(1) });
      line += 1;
    }
  }
  return added;
}

export function showFile(root, rev, path) {
  const result = git(root, ["show", `${rev}:${path}`], { allowFail: true });
  return result.status === 0 ? result.stdout : null;
}

export function listTree(root, rev, dir) {
  const result = git(root, ["ls-tree", "-r", "--name-only", "-z", rev, "--", dir], {
    allowFail: true,
  });
  return result.status === 0 ? result.stdout.split("\0").filter(Boolean).sort() : [];
}

export const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

import { readdirSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { showFile } from "./git.mjs";
import { HARNESS } from "./project.mjs";
import { commandViolation, isGenerated, isSecretPath, protectedRule } from "./policy.mjs";
import { expandBraces, parseShell } from "./shell.mjs";
import { parse as parseYaml } from "./yaml.mjs";

const READ_TOOL =
  /^(read|read_file|read_many_files|view|glob|grep|ls|list|search|codebase_search|search_file_content)$/i;
const PATCH_FILE = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm;
const PATCH_MOVE = /^\*\*\* Move to: (.+)$/gm;
const GLOB = /[*?[]/;
const WALK_LIMIT = 20000;
const SKIP_DIRS = new Set([".git", "node_modules"]);

function toolInput(input) {
  const value = input.tool_input ?? input.toolInput ?? input.args ?? input.input ?? {};
  return typeof value === "object" && value !== null ? value : {};
}

function pathsOf(args) {
  const out = [];
  for (const key of [
    "file_path",
    "filePath",
    "path",
    "notebook_path",
    "target_file",
    "absolute_path",
  ])
    if (typeof args[key] === "string") out.push(args[key]);
  for (const key of ["paths", "file_paths", "include"])
    if (Array.isArray(args[key])) out.push(...args[key].filter((p) => typeof p === "string"));
  for (const key of ["glob", "include"])
    if (typeof args[key] === "string")
      for (const glob of expandBraces(args[key]))
        out.push(
          join(
            typeof args.path === "string" ? args.path : ".",
            glob.includes("/") ? glob : `**/${glob}`,
          ),
        );
  return out;
}

export function targetsOf(input) {
  const args = toolInput(input);
  const tool = String(input.tool_name ?? input.toolName ?? input.tool ?? "");
  const quote = (s) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`);
  const text = (value) =>
    typeof value === "string"
      ? value
      : Array.isArray(value) && value.every((v) => typeof v === "string")
        ? value.map(quote).join(" ")
        : null;
  const given = [text(args.command), text(args.cmd), text(input.command)].filter((v) => v !== null);
  const reads = [];
  const writes = [];
  const commands = [];
  const patchTool = /patch/i.test(tool);
  const patches = [args.patch, args.patchText, args.input, ...given].filter(
    (v) => typeof v === "string" && v.includes("*** Begin Patch"),
  );
  for (const patch of patches)
    for (const re of [PATCH_FILE, PATCH_MOVE])
      for (const m of patch.matchAll(re)) writes.push(m[1].trim());
  for (const command of new Set(given))
    if (!(patchTool && patches.includes(command))) commands.push(command);
  const files = [
    ...pathsOf(args),
    ...(typeof input.file_path === "string" ? [input.file_path] : []),
  ];
  if (READ_TOOL.test(tool) || input.hook_event_name === "beforeReadFile") reads.push(...files);
  else writes.push(...files);
  return { tool, commands, reads, writes };
}

function real(path) {
  try {
    return realpathSync.native(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(real(parent), basename(path));
  }
}

function projectPath(root, cwd, path) {
  const full = real(isAbsolute(path) ? path : resolve(cwd, path));
  const rel = relative(real(root), full);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
  return rel.split(sep).join("/");
}

function globRegex(pattern) {
  let out = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i];
    if (c === "*" && pattern[i + 1] === "*") {
      out += pattern[i + 2] === "/" ? "(?:.*/)?" : ".*";
      i += pattern[i + 2] === "/" ? 2 : 1;
    } else if (c === "*") out += "[^/]*";
    else if (c === "?") out += "[^/]";
    else if (c === "[") {
      const end = pattern.indexOf("]", i + 1);
      if (end === -1) out += "\\[";
      else {
        out += `[${pattern
          .slice(i + 1, end)
          .replace(/^!/, "^")
          .replace(/\\/g, "\\\\")}]`;
        i = end;
      }
    } else out += c.replace(/[.+^${}()|\\]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

function projectFiles(root) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (files.length > WALK_LIMIT) return;
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(rel);
      } else files.push(rel);
    }
  };
  walk("");
  return files;
}

function expand(root, cwd, word, cache) {
  if (!GLOB.test(word)) return [word];
  const pattern = projectPath(root, cwd, word);
  if (pattern === null) return [];
  cache.files ??= projectFiles(real(root));
  if (cache.files.length > WALK_LIMIT) return null;
  const re = globRegex(pattern);
  return cache.files.filter((file) => re.test(file)).map((file) => join(real(root), file));
}

function secretRead(root, cwd, policy, words, cache) {
  for (const word of words) {
    const targets = expand(root, cwd, word, cache);
    if (targets === null) return `${word} matches too many files to check against secret files`;
    for (const target of targets) {
      const path = projectPath(root, cwd, target);
      if (path && isSecretPath(path, policy))
        return `${path} is a secret file; its contents stay out of the session`;
    }
  }
  return null;
}

const GIT_CONFIG_FILE = /(^|\/)\.gitconfig$|(^|\/)\.config\/git\/|(^|\/)\.git\/config$/;

function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function writeProblem(root, cwd, policy, raw, cache) {
  const targets = expand(root, cwd, raw, cache);
  if (targets === null) return `${raw} matches too many files to check`;
  for (const target of targets) {
    const full = real(
      isAbsolute(target) ? target : resolve(cwd, target.replace(/^~(?=\/|$)/, homedir())),
    );
    if (GIT_CONFIG_FILE.test(full.split(sep).join("/")))
      return `${target} is git configuration; it is not written by an agent`;
    const found = projectPath(root, cwd, target);
    if (!found) continue;
    const path = isDirectory(full) ? `${found}/_` : found;
    if (isSecretPath(path, policy))
      return `${path} is a secret file; it is never written by an agent`;
    if (path === ".git" || path.startsWith(".git/"))
      return `${path} is git's own data; use komuta-agents commit`;
    if (isGenerated(path))
      return `${path} is generated; change the source under .komuta/ and run komuta-agents sync`;
    const rule = protectedRule(path, policy);
    if (rule) return `${path} is protected: ${rule.because}`;
  }
  return null;
}

export function hookDecision(root, input, policy) {
  const args = toolInput(input);
  const cwd =
    [args.working_directory, args.cwd, input.cwd].find((v) => typeof v === "string") ?? root;
  const { commands, reads, writes } = targetsOf(input);
  const cache = {};
  for (const command of commands) {
    const rule = commandViolation(command, policy);
    if (rule) return `the ${rule.id} rule: ${rule.because}`;
    const shell = parseShell(command);
    const dirs = [cwd, ...shell.dirs.map((d) => resolve(cwd, d.replace(/^~(?=\/|$)/, homedir())))];
    for (const dir of dirs) {
      const read = secretRead(root, dir, policy, [...shell.words, ...shell.reads], cache);
      if (read) return read;
      for (const target of shell.writes) {
        const problem = writeProblem(root, dir, policy, target, cache);
        if (problem) return problem;
      }
    }
  }
  const read = secretRead(root, cwd, policy, reads, cache);
  if (read) return read;
  for (const raw of writes) {
    const problem = writeProblem(root, cwd, policy, raw, cache);
    if (problem) return problem;
  }
  return null;
}

function hookPolicy(project) {
  const rel = `${HARNESS}/policies/base.yaml`;
  const committed = showFile(project.root, "HEAD", rel);
  return (committed === null ? project.yaml(rel) : parseYaml(committed)) ?? {};
}

export function runHook(project, text, io) {
  let input;
  try {
    input = JSON.parse(text || "{}");
  } catch {
    io.err("komuta-agents hook: the tool call could not be read, so it is refused\n");
    return 2;
  }
  let reason;
  try {
    reason = hookDecision(project.root, input, hookPolicy(project));
  } catch (error) {
    reason = `the tool call could not be checked (${error.message})`;
  }
  if (!reason) return 0;
  const message = `Komuta policy refused this tool call: ${reason.replace(/\.$/, "")}.`;
  io.out(
    `${JSON.stringify({ decision: "deny", permission: "deny", reason: message, user_message: message, agent_message: message })}\n`,
  );
  io.err(`${message}\n`);
  return 2;
}

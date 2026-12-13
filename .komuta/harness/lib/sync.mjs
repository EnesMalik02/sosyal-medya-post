import { existsSync, lstatSync, readdirSync, realpathSync, rmdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { mergeModels } from "./models.mjs";
import { HARNESS, TEAM } from "./project.mjs";
import { headerText, sha256 } from "./text.mjs";

export { headerText };

export const MANIFEST = `${TEAM}/generated.json`;
const BLOCK_BEGIN = "<!-- komuta-agents:begin";
const BLOCK_END = "<!-- komuta-agents:end -->";
const BLOCK_ID = /^[a-z0-9-]+$/;
const SOURCE = /^\.komuta\/[A-Za-z0-9._/-]+$/;
const BLOCK_ONLY = new Set(["agents.md"]);

export function safePath(path) {
  if (typeof path !== "string" || !path || /[\\#\u0000-\u001f]/.test(path)) return false;
  const parts = path.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return false;
  if (parts.some((part) => part.toLowerCase() === ".git")) return false;
  return parts[0].toLowerCase() !== ".komuta";
}

function insideRoot(project, path) {
  const root = realpathSync(project.root);
  let probe = join(project.root, path);
  while (!existsSync(probe) && !isLink(probe)) probe = dirname(probe);
  if (isLink(probe) && !existsSync(probe)) return false;
  const resolved = join(realpathSync(probe), relative(probe, join(project.root, path)));
  if (resolved === root) return true;
  if (!resolved.startsWith(root + sep)) return false;
  return safePath(relative(root, resolved).split(sep).join("/"));
}

function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

function assertInside(project, path) {
  if (!insideRoot(project, path))
    throw new Error(`${path} resolves outside the project or into .komuta/ or .git/`);
}

function formatOf(path) {
  const name = path.split("/").pop();
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  if (["md", "mdc"].includes(ext)) return "markdown";
  if (["toml", "yaml", "yml", "sh", "py"].includes(ext)) return "hash";
  if (["js", "mjs", "cjs", "ts", "tsx", "jsx"].includes(ext)) return "slash";
  if (["html", "htm"].includes(ext)) return "html";
  if (ext === "css") return "block";
  return "none";
}

export function withHeader(content, source, format) {
  const text = headerText(source);
  if (format === "none") return content;
  if (format === "block") return `/* ${text} */\n${content}`;
  if (format === "html") {
    const doctype = /^<!doctype[^>]*>\r?\n/i.exec(content)?.[0] ?? "";
    const eol = doctype.endsWith("\r\n") ? "\r\n" : "\n";
    return `${doctype}<!-- ${text} -->${eol}${content.slice(doctype.length)}`;
  }
  if (format === "markdown") {
    const comment = `<!-- ${text} -->\n`;
    const end = content.startsWith("---\n") ? content.indexOf("\n---\n", 4) : -1;
    if (end === -1) return `${comment}\n${content}`;
    return `${content.slice(0, end + 5)}${comment}${content.slice(end + 5)}`;
  }
  const line = `${format === "slash" ? "//" : "#"} ${text}\n`;
  if (content.startsWith("#!")) {
    const eol = content.indexOf("\n") + 1;
    return `${content.slice(0, eol)}${line}${content.slice(eol)}`;
  }
  return `${line}${content}`;
}

export function hasHeader(content, source) {
  let rest = content;
  if (rest.startsWith("---\n")) {
    const end = rest.indexOf("\n---\n", 4);
    if (end !== -1) rest = rest.slice(end + 5);
  } else if (/^(#!|<!doctype)/i.test(rest)) rest = rest.slice(rest.indexOf("\n") + 1);
  rest = rest.replace(/^\r/, "");
  return rest.split("\n", 1)[0].includes(headerText(source));
}

function blockStart(id) {
  return `<!-- komuta-agents:begin ${id} -->`;
}

function lineAt(text, marker, from) {
  for (let at = text.indexOf(marker, from); at !== -1; at = text.indexOf(marker, at + 1)) {
    const end = at + marker.length;
    const lineEnd = end === text.length || text[end] === "\n" || text.startsWith("\r\n", end);
    if ((at === 0 || text[at - 1] === "\n") && lineEnd) return at;
  }
  return -1;
}

function findBlock(text, id) {
  const start = lineAt(text, blockStart(id), 0);
  if (start === -1) return null;
  const end = lineAt(text, BLOCK_END, start);
  if (end === -1) throw new Error(`block "${id}" has no end marker`);
  if (lineAt(text, blockStart(id), start + 1) !== -1)
    throw new Error(`block "${id}" appears twice`);
  return { start, end: end + BLOCK_END.length };
}

function renderBlock(output) {
  const body = withHeader(output.content.trimEnd() + "\n", output.source, "markdown");
  return `${blockStart(output.block)}\n${body}${BLOCK_END}`;
}

function manifestKey(output) {
  return output.block ? `${output.path}#${output.block}` : output.path;
}

function finalContent(output) {
  if (output.encoding) return output.content;
  return output.block
    ? renderBlock(output)
    : withHeader(output.content, output.source, output.format ?? formatOf(output.path));
}

function readOnly(project) {
  const facade = {};
  for (const name of ["read", "bytes", "exists", "list", "json", "yaml", "document", "path"])
    facade[name] = project[name].bind(project);
  return Object.freeze({ ...facade, root: project.root });
}

export function context(project) {
  return {
    project: readOnly(project),
    version: project.version,
    roles: project.roles(),
    skills: project.skills(),
    team: project.team(),
    instances: project.instances(),
    commands: project.commands(),
    models: mergeModels(
      project.optionalYaml(`${HARNESS}/models.yaml`) ?? {},
      project.optionalYaml(`${TEAM}/models.override.yaml`),
    ),
    policy: project.optionalYaml(`${HARNESS}/policies/base.yaml`) ?? {},
    headerText,
  };
}

export async function loadAdapters(project) {
  const adapters = [];
  for (const dir of project.adapters()) {
    const file = `${dir}/adapter.mjs`;
    const module = await import(
      `${pathToFileURL(project.path(file)).href}?sha256=${sha256(project.read(file))}`
    );
    const adapter = module.default ?? module;
    if (typeof adapter.id !== "string" || typeof adapter.outputs !== "function")
      throw new Error(`${dir}/adapter.mjs must export { id, outputs(ctx) }`);
    if (adapter.id !== dir.split("/").pop())
      throw new Error(`${dir}/adapter.mjs id must be "${dir.split("/").pop()}"`);
    adapters.push(adapter);
  }
  return adapters;
}

function checkOutput(adapter, output) {
  const where = `adapter ${adapter.id}`;
  if (!safePath(output?.path))
    throw new Error(
      `${where}: output path "${output?.path}" must be a plain relative path outside .komuta/ and .git/`,
    );
  if (
    typeof output.source !== "string" ||
    !SOURCE.test(output.source) ||
    output.source.includes("..")
  )
    throw new Error(`${where}: ${output.path} needs a plain source path under .komuta/`);
  if (typeof output.content !== "string")
    throw new Error(`${where}: ${output.path} content must be a string`);
  if (
    output.encoding !== undefined &&
    (output.encoding !== "base64" ||
      output.block !== undefined ||
      !isSkillCopy(output.path, output.source))
  )
    throw new Error(`${where}: ${output.path} encoding "base64" is only for skill file copies`);
  if (output.block === undefined) {
    if (BLOCK_ONLY.has(output.path.toLowerCase()))
      throw new Error(`${where}: ${output.path} may only receive a block`);
    return;
  }
  if (!BLOCK_ID.test(output.block)) throw new Error(`${where}: ${output.path} block id is invalid`);
  if (output.content.includes(BLOCK_BEGIN) || output.content.includes(BLOCK_END))
    throw new Error(`${where}: ${output.path} block content contains a block marker`);
}

export async function plan(project) {
  const ctx = context(project);
  const outputs = new Map();
  const kinds = new Map();
  for (const adapter of await loadAdapters(project)) {
    for (const output of await adapter.outputs(ctx)) {
      checkOutput(adapter, output);
      assertInside(project, output.path);
      const key = manifestKey(output);
      if (outputs.has(key))
        throw new Error(`${key} is produced by both ${outputs.get(key).adapter} and ${adapter.id}`);
      const kind = output.block ? "block" : "file";
      const other = kinds.get(output.path);
      if (other && other !== kind)
        throw new Error(`${output.path} is both a whole file and a block`);
      kinds.set(output.path, kind);
      const content = finalContent(output);
      outputs.set(key, { ...output, adapter: adapter.id, key, content, sha256: sha256(content) });
    }
  }
  return new Map([...outputs.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
}

const SKILL_SOURCE = /^\.komuta\/harness\/skills\/([a-z0-9-]+)\/([^#]+)$/;

export function isSkillCopy(path, source) {
  const match = SKILL_SOURCE.exec(source ?? "");
  return Boolean(match) && path.endsWith(`/${match[1]}/${match[2]}`);
}

function skillRoot(path, source) {
  const [, name, rest] = SKILL_SOURCE.exec(source);
  return path.slice(0, -`/${name}/${rest}`.length);
}

function skillRoots(outputs) {
  const roots = new Set();
  for (const output of outputs.values())
    if (isSkillCopy(output.path, output.source)) roots.add(skillRoot(output.path, output.source));
  return roots;
}

function checkManifestKey(key, entry) {
  const [path, block, ...rest] = key.split("#");
  const valid =
    safePath(path) &&
    !rest.length &&
    (block === undefined ? !BLOCK_ONLY.has(path.toLowerCase()) : BLOCK_ID.test(block)) &&
    /^[0-9a-f]{64}$/.test(entry?.sha256 ?? "") &&
    (entry.encoding === undefined ||
      (entry.encoding === "base64" && block === undefined && isSkillCopy(path, entry.source)));
  if (!valid) throw new Error(`${MANIFEST} has an unsafe entry "${key}"; restore it from git`);
}

export function readManifest(project) {
  const manifest = project.exists(MANIFEST) ? project.json(MANIFEST) : {};
  const files = manifest.files ?? {};
  if (typeof files !== "object" || Array.isArray(files))
    throw new Error(`${MANIFEST} files must be an object`);
  for (const [key, entry] of Object.entries(files)) checkManifestKey(key, entry);
  const skillRoots = manifest["skill-roots"] ?? [];
  if (!Array.isArray(skillRoots) || !skillRoots.every((root) => safePath(root)))
    throw new Error(`${MANIFEST} skill-roots must be plain relative paths; restore it from git`);
  return { harness: manifest.harness ?? null, files, skillRoots };
}

function current(project, entry) {
  const path = entry.path ?? entry.key.split("#")[0];
  assertInside(project, path);
  if (!project.exists(path)) return null;
  if (entry.encoding) return project.bytes(path);
  const text = project.read(path).replace(/\r\n/g, "\n");
  const block = entry.block ?? (entry.key.includes("#") ? entry.key.split("#")[1] : null);
  if (!block) return text;
  const found = findBlock(text, block);
  return found ? text.slice(found.start, found.end) : null;
}

function manifestOf(project, outputs) {
  const files = {};
  for (const output of outputs.values())
    files[output.key] = output.encoding
      ? { source: output.source, sha256: output.sha256, encoding: output.encoding }
      : { source: output.source, sha256: output.sha256 };
  const roots = [...skillRoots(outputs)].sort();
  const manifest = { harness: project.version, files };
  if (roots.length) manifest["skill-roots"] = roots;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export async function check(project) {
  const outputs = await plan(project);
  const manifest = readManifest(project);
  const drift = [];
  for (const output of outputs.values()) {
    const actual = current(project, output);
    if (actual === null) drift.push({ path: output.key, problem: "missing" });
    else if (actual !== output.content) {
      const recorded = manifest.files[output.key]?.sha256;
      drift.push({
        path: output.key,
        problem: recorded && sha256(actual) !== recorded ? "edited by hand" : "out of date",
      });
    }
  }
  for (const key of Object.keys(manifest.files)) {
    if (
      !outputs.has(key) &&
      current(project, { key, encoding: manifest.files[key].encoding }) !== null
    )
      drift.push({ path: key, problem: "stale" });
  }
  if (!project.exists(MANIFEST) || project.read(MANIFEST) !== manifestOf(project, outputs))
    drift.push({ path: MANIFEST, problem: "out of date" });
  return drift;
}

function writeBlock(project, output) {
  const text = project.exists(output.path) ? project.read(output.path) : "";
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const content = output.content.replace(/\n/g, eol);
  const found = findBlock(text, output.block);
  if (found)
    project.write(output.path, text.slice(0, found.start) + content + text.slice(found.end));
  else
    project.write(output.path, `${text.trimEnd()}${text.trim() ? eol + eol : ""}${content}${eol}`);
}

function removeBlock(project, key) {
  const [path, block] = key.split("#");
  const text = project.read(path);
  const found = findBlock(text, block);
  if (!found) return;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const before = text.slice(0, found.start).trimEnd();
  const after = text.slice(found.end).replace(/^(\r?\n)+/, "");
  const rest = before && after ? `${before}${eol}${eol}${after}` : before || after;
  project.write(path, rest && !rest.endsWith("\n") ? `${rest}${eol}` : rest);
}

function pruneEmptyDirs(project, path) {
  let dir = dirname(path);
  while (dir !== "." && dir !== "") {
    const full = project.path(dir);
    try {
      if (readdirSync(full).length) return;
      rmdirSync(full);
    } catch {
      return;
    }
    dir = dirname(dir);
  }
}

function guardOverwrite(project, output, manifest, options) {
  const actual = current(project, output);
  if (actual === null || actual === output.content) return;
  const recorded = manifest.files[output.key]?.sha256;
  if (!recorded && !output.block && !options.adopt)
    throw new Error(`${output.key} exists and was not generated; move it away or run sync --adopt`);
  if (recorded && sha256(actual) !== recorded && !options.force)
    throw new Error(
      `${output.key} was edited by hand; change its source under .komuta/ or run sync --force`,
    );
}

export async function sync(project, options = {}) {
  const outputs = await plan(project);
  const manifest = readManifest(project);
  for (const output of outputs.values()) guardOverwrite(project, output, manifest, options);
  const stale = [];
  const kept = [];
  const roots = new Set([...skillRoots(outputs), ...manifest.skillRoots]);
  const copy = (key, source) => isSkillCopy(key, source) && roots.has(skillRoot(key, source));
  for (const key of Object.keys(manifest.files)) {
    if (outputs.has(key)) continue;
    const entry = manifest.files[key];
    const actual = current(project, { key, encoding: entry.encoding });
    if (actual === null) continue;
    const removable =
      key.includes("#") || copy(key, entry.source) || hasHeader(actual, entry.source);
    if (removable && sha256(actual) === manifest.files[key].sha256) stale.push(key);
    else if (options.force || !removable) kept.push(key);
    else
      throw new Error(
        `${key} is no longer generated but was edited by hand; delete it yourself or run sync --force to keep it`,
      );
  }
  const changed = [];
  for (const output of outputs.values()) {
    if (current(project, output) === output.content) continue;
    if (output.block) writeBlock(project, output);
    else if (output.encoding) project.writeBytes(output.path, output.content);
    else project.write(output.path, output.content);
    changed.push({ path: output.key, action: "write" });
  }
  for (const key of stale) {
    if (key.includes("#")) removeBlock(project, key);
    else {
      project.remove(key);
      pruneEmptyDirs(project, key);
    }
    changed.push({ path: key, action: "remove" });
  }
  for (const key of kept) changed.push({ path: key, action: "keep" });
  const next = manifestOf(project, outputs);
  if (!project.exists(MANIFEST) || project.read(MANIFEST) !== next) {
    project.write(MANIFEST, next);
    changed.push({ path: MANIFEST, action: "write" });
  }
  return changed;
}

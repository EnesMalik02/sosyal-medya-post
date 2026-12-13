import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { splitFrontmatter } from "./text.mjs";
import { parse } from "./yaml.mjs";

export const HARNESS = ".komuta/harness";
export const TEAM = ".komuta/team";
export const WORK = ".komuta/work";

export function findRoot(start = process.cwd()) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, HARNESS, "VERSION"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`no ${HARNESS}/VERSION found above ${start}`);
    dir = parent;
  }
}

const posix = (path) => path.split(sep).join("/");

export class Project {
  constructor(root) {
    this.root = resolve(root);
    this.schemas = new Map();
  }

  path(rel) {
    return join(this.root, rel);
  }

  exists(rel) {
    return existsSync(this.path(rel));
  }

  read(rel) {
    return readFileSync(this.path(rel), "utf8");
  }

  bytes(rel) {
    return readFileSync(this.path(rel)).toString("base64");
  }

  writeBytes(rel, base64) {
    mkdirSync(dirname(this.path(rel)), { recursive: true });
    writeFileSync(this.path(rel), Buffer.from(base64, "base64"));
  }

  write(rel, content) {
    mkdirSync(dirname(this.path(rel)), { recursive: true });
    writeFileSync(this.path(rel), content);
  }

  remove(rel) {
    rmSync(this.path(rel), { force: true, recursive: true });
  }

  list(rel, { recursive = false, dirs = false } = {}) {
    if (!this.exists(rel) || !statSync(this.path(rel)).isDirectory()) return [];
    const out = [];
    for (const entry of readdirSync(this.path(rel), { withFileTypes: true })) {
      const child = posix(join(rel, entry.name));
      if (entry.isDirectory()) {
        if (dirs) out.push(child);
        if (recursive) out.push(...this.list(child, { recursive, dirs }));
      } else if (entry.isFile() && !dirs) out.push(child);
    }
    return out.sort();
  }

  json(rel) {
    return JSON.parse(this.read(rel));
  }

  yaml(rel) {
    return parse(this.read(rel));
  }

  document(rel) {
    return { file: rel, ...splitFrontmatter(this.read(rel)) };
  }

  get version() {
    return this.read(`${HARNESS}/VERSION`).trim();
  }

  schema(name) {
    if (!this.schemas.has(name))
      this.schemas.set(name, this.json(`${HARNESS}/schemas/${name}.schema.json`));
    return this.schemas.get(name);
  }

  documents(rel) {
    return this.list(rel)
      .filter((file) => file.endsWith(".md"))
      .map((file) => this.document(file));
  }

  roles() {
    return this.documents(`${HARNESS}/catalog/roles`);
  }

  skills() {
    return this.list(`${HARNESS}/skills`, { dirs: true }).map((dir) => ({
      name: dir.split("/").pop(),
      dir,
      files: this.list(dir, { recursive: true }),
      ...(this.exists(`${dir}/SKILL.md`)
        ? this.document(`${dir}/SKILL.md`)
        : { file: `${dir}/SKILL.md`, data: null, body: "" }),
    }));
  }

  team() {
    return this.exists(`${TEAM}/team.yaml`) ? this.yaml(`${TEAM}/team.yaml`) : null;
  }

  instances() {
    return this.documents(`${TEAM}/agents`);
  }

  stories() {
    return this.documents(`${WORK}/stories`);
  }

  commands() {
    return this.documents(`${HARNESS}/workflows/commands`);
  }

  optionalYaml(rel) {
    return this.exists(rel) ? this.yaml(rel) : null;
  }

  adapters() {
    return this.list(`${HARNESS}/adapters`, { dirs: true }).filter((dir) =>
      this.exists(`${dir}/adapter.mjs`),
    );
  }
}

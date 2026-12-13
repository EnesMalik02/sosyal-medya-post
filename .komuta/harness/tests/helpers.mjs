import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Project } from "../lib/project.mjs";

export const HARNESS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");

export function example(name) {
  return readFileSync(join(HARNESS_DIR, "schemas/examples", name), "utf8");
}

export function tempProject(t, files = {}, { copy = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), "komuta-agents-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ["schemas", ...copy])
    cpSync(join(HARNESS_DIR, name), join(root, ".komuta/harness", name), { recursive: true });
  writeFileSync(join(root, ".komuta/harness/VERSION"), "0.1.0\n");
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return new Project(root);
}

export function skill(name, extra = "") {
  return `---\nname: ${name}\ndescription: Use when a test needs the ${name} skill.\n${extra}---\n\n# ${name}\n`;
}

export function catalogFiles() {
  const role = example("role.example.md");
  const reviewer = role
    .replace("id: backend-dev", "id: reviewer")
    .replace("story-section: dev-notes", "story-section: review");
  const files = {
    ".komuta/harness/catalog/roles/backend-dev.md": role,
    ".komuta/harness/catalog/roles/reviewer.md": reviewer,
  };
  for (const name of [
    "tdd",
    "story-handoff",
    "definition-of-done",
    "repo-conventions",
    "systematic-debugging",
  ])
    files[`.komuta/harness/skills/${name}/SKILL.md`] = skill(name);
  return files;
}

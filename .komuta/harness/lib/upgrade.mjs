import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve, sep } from "node:path";
import { HARNESS } from "./project.mjs";
import { splitFrontmatter } from "./text.mjs";

export const DEFAULT_SOURCE = "/opt/komuta/templates/node-react-v1/.komuta/harness";

function parseVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (!match) throw new Error(`"${text.trim()}" is not a MAJOR.MINOR.PATCH version`);
  return match.slice(1).map(Number);
}

export function compareVersions(a, b) {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

export function migrations(source, from, to) {
  const dir = join(source, "migrations");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^\d+\.\d+\.\d+\.md$/.test(name))
    .map((name) => {
      const version = name.replace(/\.md$/, "");
      const { data, body } = splitFrontmatter(readFileSync(join(dir, name), "utf8"));
      return { version, breaking: data?.breaking === true, notes: body.trim() };
    })
    .filter((m) => compareVersions(m.version, from) > 0 && compareVersions(m.version, to) <= 0)
    .sort((a, b) => compareVersions(a.version, b.version));
}

export function planUpgrade(project, from = DEFAULT_SOURCE) {
  const source = resolve(from);
  if (!existsSync(join(source, "VERSION")))
    throw new Error(`${source} has no VERSION; it is not a harness directory`);
  const real = realpathSync(source);
  const own = realpathSync(project.path(HARNESS));
  const within = (a, b) => a === b || a.startsWith(b + sep);
  if (within(real, own) || within(own, real))
    throw new Error("the upgrade source overlaps this project's own harness");
  const local = project.version;
  const target = readFileSync(join(source, "VERSION"), "utf8").trim();
  const newer = compareVersions(target, local) > 0;
  return {
    source,
    local,
    target,
    newer,
    migrations: newer ? migrations(source, local, target) : [],
  };
}

export function applyUpgrade(project, upgrade, { acceptBreaking = false } = {}) {
  if (!upgrade.newer) return false;
  const breaking = upgrade.migrations.filter((m) => m.breaking);
  if (breaking.length && !acceptBreaking)
    throw new Error(
      `breaking changes in ${breaking.map((m) => m.version).join(", ")}; read the notes and rerun with --accept-breaking`,
    );
  const harness = project.path(HARNESS);
  const staging = `${harness}.upgrade`;
  const previous = `${harness}.previous`;
  rmSync(staging, { recursive: true, force: true });
  try {
    cpSync(upgrade.source, staging, { recursive: true });
    if (readFileSync(join(staging, "VERSION"), "utf8").trim() !== upgrade.target)
      throw new Error("the copied harness does not carry the expected VERSION");
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  rmSync(previous, { recursive: true, force: true });
  renameSync(harness, previous);
  try {
    renameSync(staging, harness);
  } catch (error) {
    renameSync(previous, harness);
    throw error;
  }
  rmSync(previous, { recursive: true, force: true });
  return true;
}

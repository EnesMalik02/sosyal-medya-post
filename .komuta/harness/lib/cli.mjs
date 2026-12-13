import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findRoot, HARNESS, Project } from "./project.mjs";
import { check, sync } from "./sync.mjs";
import { applyUpgrade, DEFAULT_SOURCE, planUpgrade } from "./upgrade.mjs";
import { DEFAULT_WAIT_SECONDS, waitForDependencies } from "./deps.mjs";
import { noArguments, parseArgs, UsageError } from "./args.mjs";
import { runHook } from "./hook.mjs";
import { HARNESS_DRIFT_CODE } from "./team.mjs";
import { runTeam, TEAM_USAGE } from "./team-cli.mjs";
import { VCS_COMMANDS, VCS_USAGE } from "./vcs-cli.mjs";
import { validateProject } from "./validate.mjs";
import { describeDirection, DIRECTION_FILE, directionFor } from "./direction.mjs";

const USAGE = `usage: komuta-agents <command> [options]

  sync [--adopt] [--force]   write every platform file from .komuta/ sources
  validate [--json]          check roles, skills, team, stories and policies
  check                      fail when generated files differ from their sources
  deps [--wait <seconds>]    fail until npm has installed node_modules; inside a sandbox wait for
                             the workspace setup first (default ${DEFAULT_WAIT_SECONDS} s)
  upgrade [--from <dir>] [--accept-breaking]
                             replace .komuta/harness with a newer template copy
  team <subcommand>          assess the request, compose and run the team (team help)
  design-direction [--reroll]
                             print the product's drawn design direction (drawn once, kept in
                             ${DIRECTION_FILE}); --reroll draws another once
${VCS_USAGE}  hook                       PreToolUse check for platform hooks (tool call JSON on stdin)
  help                       show this text
`;

export { parseArgs, UsageError };

const OWN_ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function rootFor(command, cwd) {
  try {
    return findRoot(cwd);
  } catch (error) {
    if (command === "hook") return OWN_ROOT;
    throw error;
  }
}

function runValidate(project, argv, io) {
  const { options, rest } = parseArgs(argv, { json: "flag" });
  noArguments(rest);
  const report = validateProject(project);
  if (options.json) io.out(`${JSON.stringify({ problems: report.problems }, null, 2)}\n`);
  else if (report.problems.length)
    for (const p of report.problems) io.err(`${p.file}: ${p.message}\n`);
  else io.out(`validate: ${report.files} files, no problems\n`);
  return report.problems.length ? 1 : 0;
}

async function runCheck(project, argv, io) {
  noArguments(parseArgs(argv, {}).rest);
  const drift = await check(project);
  if (!drift.length) {
    io.out("check: generated files match their sources\n");
    return 0;
  }
  for (const d of drift) io.err(`${d.path}: ${d.problem}\n`);
  io.err("check: run `npm run agents:sync` and commit the result\n");
  return 1;
}

async function runDeps(project, argv, io) {
  const { options, rest } = parseArgs(argv, { wait: "value" });
  noArguments(rest);
  if (options.wait !== undefined && !/^\d+$/.test(options.wait))
    throw new UsageError("--wait takes a whole number of seconds");
  const waitSeconds = options.wait === undefined ? DEFAULT_WAIT_SECONDS : Number(options.wait);
  const state = await waitForDependencies(project, {
    waitSeconds,
    onWait: (s) =>
      io.out(`deps: the workspace is still installing dependencies; waiting up to ${s} s\n`),
  });
  if (state === "installed") {
    io.out("deps: dependencies are installed\n");
    return 0;
  }
  if (state === "missing")
    io.err("deps: node_modules is not installed; run npm ci, then run the check again\n");
  else
    io.err(
      `deps: dependencies are still not installed after ${waitSeconds} s because the workspace setup has not finished or has failed; wait until the workspace is Ready (restart it if setup failed), then run the check again\n`,
    );
  return 1;
}

async function runSync(project, argv, io) {
  const { options, rest } = parseArgs(argv, { adopt: "flag", force: "flag" });
  noArguments(rest);
  const changed = await sync(project, options);
  const verbs = {
    write: "wrote",
    remove: "removed",
    keep: "kept (no longer generated; edited or without a GENERATED header, delete it yourself)",
  };
  for (const c of changed) io.out(`${verbs[c.action]} ${c.path}\n`);
  io.out(`sync: ${changed.length} change${changed.length === 1 ? "" : "s"}\n`);
  return 0;
}

function rerun(project, ...args) {
  const result = spawnSync(
    process.execPath,
    [project.path(`${HARNESS}/bin/komuta-agents`), ...args],
    {
      cwd: project.root,
      stdio: "inherit",
    },
  );
  return result.status ?? 1;
}

function runUpgrade(project, argv, io) {
  const { options, rest } = parseArgs(argv, { from: "value", "accept-breaking": "flag" });
  noArguments(rest);
  const upgrade = planUpgrade(project, options.from ?? DEFAULT_SOURCE);
  if (!upgrade.newer) {
    io.out(`upgrade: ${upgrade.local} is current (source has ${upgrade.target})\n`);
    return 0;
  }
  for (const m of upgrade.migrations)
    io.out(`\n== ${m.version}${m.breaking ? " (breaking)" : ""}\n${m.notes}\n`);
  applyUpgrade(project, upgrade, { acceptBreaking: options["accept-breaking"] === true });
  io.out(`upgrade: ${upgrade.local} -> ${upgrade.target}\n`);
  const status = rerun(project, "sync") || rerun(project, "team", "refresh");
  if (status) return status;
  const run = spawnSync(
    process.execPath,
    [project.path(`${HARNESS}/bin/komuta-agents`), "validate", "--json"],
    { cwd: project.root, encoding: "utf8" },
  );
  let problems;
  try {
    problems = JSON.parse(run.stdout).problems;
  } catch {
    io.err(run.stderr || run.stdout || "upgrade: validate did not report\n");
    return 1;
  }
  const blocking = problems.filter((p) => p.code !== HARNESS_DRIFT_CODE);
  for (const p of blocking) io.err(`${p.file}: ${p.message}\n`);
  if (blocking.length) return 1;
  io.out(
    "upgrade: commit it with komuta-agents commit --role orchestrator --story none --change harness-upgrade\n",
  );
  if (problems.length)
    io.out(
      "upgrade: then run `npm run team -- rescale` and commit team.yaml with komuta-agents commit --role orchestrator --story none\n",
    );
  return 0;
}

function runDesignDirection(project, argv, io) {
  const { options, rest } = parseArgs(argv, { reroll: "flag" });
  noArguments(rest);
  const result = directionFor(project, { reroll: options.reroll });
  io.out(describeDirection(result.draw));
  if (result.fresh)
    io.out(`design-direction: saved to ${DIRECTION_FILE}; commit it with the design brief\n`);
  return 0;
}

const COMMANDS = {
  sync: runSync,
  validate: runValidate,
  check: runCheck,
  deps: runDeps,
  upgrade: runUpgrade,
  team: runTeam,
  "design-direction": runDesignDirection,
  hook: (project, argv, io) => {
    noArguments(parseArgs(argv, {}).rest);
    return runHook(project, io.stdin ? io.stdin() : readFileSync(0, "utf8"), io);
  },
  ...VCS_COMMANDS,
};

export async function main(
  argv,
  io = { out: (s) => process.stdout.write(s), err: (s) => process.stderr.write(s) },
  cwd = process.cwd(),
) {
  const [command, ...rest] = argv;
  if (!command || command === "help" || command === "--help") {
    io.out(USAGE);
    return command ? 0 : 2;
  }
  try {
    const handler = COMMANDS[command];
    if (!handler) throw new UsageError(`unknown command ${command}`);
    return await handler(new Project(rootFor(command, cwd)), rest, io);
  } catch (error) {
    io.err(`komuta-agents ${command}: ${error.message}\n`);
    if (error instanceof UsageError) io.err(command === "team" ? TEAM_USAGE : USAGE);
    return error instanceof UsageError ? 2 : 1;
  }
}

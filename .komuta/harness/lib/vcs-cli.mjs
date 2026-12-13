import { readFileSync } from "node:fs";
import { noArguments, parseArgs, UsageError } from "./args.mjs";
import { addedLines, changedFiles, EMPTY_TREE, parseTrailers, revParse } from "./git.mjs";
import { basePolicy, guardStaged, rulesAt, Revision } from "./guard.mjs";
import {
  branch,
  commit,
  diffOwners,
  guard,
  hooksInstall,
  merge,
  park,
  SAVE_LIMIT,
  scrub,
  unpark,
  vcsStatus,
} from "./vcs.mjs";

function report(problems, io, label) {
  for (const p of problems)
    io.err(`${label}: ${p.sha ? `${p.sha.slice(0, 12)} ` : ""}${p.message ?? p}\n`);
  return problems.length ? 1 : 0;
}

function messageGuard(root, file) {
  const trailers = parseTrailers(readFileSync(file, "utf8"));
  const role = trailers.get("Komuta-Role")?.[0];
  if (!role)
    return [
      "add a Komuta-Role trailer (Komuta-Role: human for a person) or commit with komuta-agents commit",
    ];
  if (role === "human" || (trailers.has("Komuta-Merge") && revParse(root, "MERGE_HEAD"))) {
    const head = revParse(root, "HEAD");
    const rules = rulesAt(new Revision(root, head));
    const from = head ?? EMPTY_TREE;
    return basePolicy(rules, changedFiles(root, from), addedLines(root, from), {
      allowHarness: true,
    })
      .filter((p) => p.secret)
      .map((p) => p.message);
  }
  const own = new Set(["Komuta-Role", "Komuta-Instance", "Komuta-Story"]);
  return guardStaged(root, {
    role,
    instance: trailers.get("Komuta-Instance")?.[0] ?? role,
    story: trailers.get("Komuta-Story")?.[0] ?? null,
    extra: [...trailers]
      .filter(([key]) => !own.has(key))
      .flatMap(([key, values]) => values.map((value) => `${key}: ${value}`)),
  }).map((p) => p.message);
}

function runGuard(project, argv, io) {
  const { options, rest } = parseArgs(argv, { range: "value", message: "value", record: "flag" });
  noArguments(rest);
  if (options.message) {
    const problems = messageGuard(project.root, options.message);
    if (!problems.length) io.out("guard: commit is within its role's rules\n");
    return report(problems, io, "guard");
  }
  const result = guard(project, { range: options.range, record: options.record === true });
  io.out(
    `guard: ${result.commits.length} commit(s) from ${result.base ? result.base.slice(0, 12) : "the root"} to ${result.head}\n`,
  );
  if (!result.problems.length) io.out("guard: no problems\n");
  return report(result.problems, io, "guard");
}

async function runCommit(project, argv, io) {
  const { options, rest } = parseArgs(
    argv.map((arg) => (arg === "-m" ? "--message" : arg)),
    { role: "value", instance: "value", story: "value", message: "value", change: "value" },
  );
  noArguments(rest);
  if (!options.role || !options.story) throw new UsageError("commit needs --role and --story");
  if (options.change !== undefined && options.change !== "harness-upgrade")
    throw new UsageError(
      "--change takes only harness-upgrade; park and unpark have their own commands",
    );
  const { change, ...others } = options;
  const result = await commit(project, {
    ...others,
    ...(change ? { extra: ["Komuta-Change: harness-upgrade"], upgrade: true } : {}),
  });
  if (!result.committed) return report(result.problems, io, "commit");
  io.out(
    `commit: ${result.sha.slice(0, 12)} (${result.paths.length} path${result.paths.length === 1 ? "" : "s"})\n`,
  );
  return 0;
}

function runBranch(project, argv, io) {
  const { rest } = parseArgs(argv, {});
  io.out(`branch: switched to ${branch(project, rest)}\n`);
  return 0;
}

function runMerge(project, argv, io) {
  noArguments(parseArgs(argv, {}).rest);
  const result = merge(project);
  io.out(
    `merge: ${result.stories.join(", ")} merged (${result.sha.slice(0, 12)}); suggest saving to GitHub now\n`,
  );
  return 0;
}

async function runPark(project, argv, io, action = park, verb = "parked") {
  const { rest } = parseArgs(argv, {});
  if (rest.length !== 1) throw new UsageError("name exactly one STORY-NNN");
  const result = await action(project, rest[0]);
  if (!result.committed) return report(result.problems, io, verb);
  io.out(`${verb}: ${rest[0]} (${result.sha.slice(0, 12)})\n`);
  return 0;
}

function runStatus(project, argv, io) {
  const { options, rest } = parseArgs(argv, { json: "flag" });
  noArguments(rest);
  const state = vcsStatus(project);
  if (options.json) {
    io.out(`${JSON.stringify(state, null, 2)}\n`);
    return 0;
  }
  io.out(`branch: ${state.branch ?? "(detached)"}\n`);
  io.out(`story branches: ${state.storyBranches.join(", ") || "none"}\n`);
  io.out(`guarded up to: ${state.guarded ? state.guarded.slice(0, 12) : "nothing yet"}\n`);
  io.out(
    `unsaved commits: ${state.unsaved} of ${SAVE_LIMIT} per save${state.saveWarning ? " (save soon)" : ""}\n`,
  );
  if (state.uncommitted.length) io.out(`uncommitted: ${state.uncommitted.length} path(s)\n`);
  if (state.locked) io.out("lock: a komuta-agents commit is running\n");
  return 0;
}

function runDiff(project, argv, io) {
  const { options, rest } = parseArgs(argv, { json: "flag" });
  noArguments(rest);
  const rows = diffOwners(project);
  if (options.json) io.out(`${JSON.stringify(rows, null, 2)}\n`);
  else
    for (const row of rows)
      io.out(
        `${row.path}  roles: ${row.roles.join(", ") || "none"}  stories: ${row.stories.join(", ") || "none"}\n`,
      );
  return 0;
}

function runScrub(project, argv, io) {
  const { options, rest } = parseArgs(argv, { confirm: "flag" });
  if (rest.length !== 1) throw new UsageError("scrub needs the commit that added the secret");
  const result = scrub(project, rest[0], { confirm: options.confirm === true });
  io.out(
    `scrub: ${result.rewritten} unsaved commit(s) rebuilt without ${result.paths.join(", ")}\n`,
  );
  io.out(
    "scrub: the files are still in the working tree; remove the secret from them and commit again\n",
  );
  io.out("scrub: treat the secret as exposed and rotate it\n");
  return 0;
}

function runHooks(project, argv, io) {
  const { rest } = parseArgs(argv, {});
  if (rest[0] !== "install" || rest.length !== 1) throw new UsageError("usage: hooks install");
  io.out(`hooks: installed ${hooksInstall(project)}\n`);
  return 0;
}

export const VCS_COMMANDS = {
  guard: runGuard,
  commit: runCommit,
  branch: runBranch,
  merge: runMerge,
  park: (p, a, io) => runPark(p, a, io),
  unpark: (p, a, io) => runPark(p, a, io, unpark, "unparked"),
  status: runStatus,
  diff: runDiff,
  scrub: runScrub,
  hooks: runHooks,
};

export const VCS_USAGE = `  guard [--range A..B] [--record] | --message <file>
                             check commits (range) or one commit message (hook)
  commit --role R [--instance I] --story S|none -m <message> [--change harness-upgrade]
                             stage the role's story paths, guard and commit with trailers
  branch STORY-NNN...        open the story branch from main
  merge                      merge the done story branch into main (--no-ff)
  park STORY-NNN | unpark STORY-NNN
                             keep an unfinished story as a patch across a save
  status [--json] | diff [--json]
                             git state for the team; owners of uncommitted paths
  scrub <sha> --confirm      rebuild unsaved commits without a committed secret (a person runs it)
  hooks install              optional commit-msg hook outside the sandbox
`;

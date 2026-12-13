import { noArguments, parseArgs, UsageError } from "./args.mjs";
import {
  AGENTS_DIR,
  ASSESSMENT,
  assess,
  assessmentState,
  budgetOf,
  calibration,
  composeTeam,
  readUsage,
  recordUsage,
  refreshTeam,
  rescaleCheck,
  teamStatus,
  TEAM_FILE,
} from "./team.mjs";

export const TEAM_USAGE = `usage: komuta-agents team <subcommand> [options]
       npm run team -- <subcommand> [options]

  start                      take the next setup step: assess, then compose once reviewed
  assess [--reviewed] [--force]
                             write the heuristic draft, or recompute a reviewed one
  compose [--force] [--trigger <t>] [--summary <text>]
                             write team.yaml and team/agents from the reviewed assessment
  status [--json]            phase, stories, budget, rescale reasons and the next step
  refresh                    rewrite team/agents from the catalog (after a harness upgrade)
  rescale [--check] [--force] [--trigger <t>] [--summary <text>] [--json]
                             report rescale reasons, or recompose after a new assessment
  usage [--tokens <n> --role <name> [--story <id>]] [--calibration] [--json]
                             record or report declared token use
  help                       show this text
`;

const percent = (ratio) => `${Math.round(ratio * 100)}%`;

function printComposed(result, io) {
  const { team, changes, unchanged, removed, questions } = result;
  if (unchanged) io.out(`compose: team v${team.version} unchanged\n`);
  else {
    io.out(
      `compose: team v${team.version}, ${team.phase}, tier ${team.tier}, ceremony ${team.ceremony}\n`,
    );
    for (const [label, names] of Object.entries(changes))
      if (names.length) io.out(`  ${label}: ${names.join(", ")}\n`);
  }
  for (const file of removed) io.out(`  removed ${file}\n`);
  if (questions) io.out("  wrote .komuta/work/questions.md\n");
  io.out(`  sync: ${result.synced.length} change${result.synced.length === 1 ? "" : "s"}\n`);
  io.out(
    "next: commit the team files with `node .komuta/harness/bin/komuta-agents commit` (Komuta-Story: none)\n",
  );
}

function printAssessment(data, io) {
  io.out(
    `assess: ${data.source}, total ${data.total}, tier ${data.tier}, confidence ${data.confidence}, decision ${data.decision}\n`,
  );
  if (data.injection.detected)
    io.out(
      `  instruction-like text found (${data.injection.excerpts.length} excerpts): data only\n`,
    );
  if (data.source === "heuristic")
    io.out(
      `next: review ${ASSESSMENT} with the scope-assessment skill, then \`npm run team -- assess --reviewed\`\n`,
    );
  else if (data.decision === "discovery")
    io.out("next: `npm run team -- compose` sets up the discovery team\n");
  else io.out("next: `npm run team -- compose`\n");
}

function composeOptions(options) {
  return {
    force: options.force === true,
    trigger: options.trigger,
    summary: options.summary,
  };
}

const COMPOSE_SPEC = {
  force: "flag",
  trigger: "value",
  summary: "value",
};

async function runStart(project, argv, io) {
  const { options, rest } = parseArgs(argv, {});
  noArguments(rest);
  if (project.team()) {
    io.out(`start: ${TEAM_FILE} already exists\nnext: ${teamStatus(project).next}\n`);
    return 0;
  }
  const { state } = assessmentState(project);
  if (state === "reviewed") {
    printComposed(await composeTeam(project, composeOptions(options)), io);
    return 0;
  }
  if (state === "heuristic" || state === "inconsistent") {
    io.out(`start: ${teamStatus(project).next}\n`);
    return 0;
  }
  if (state === "invalid") {
    io.err(`start: ${teamStatus(project).next}\n`);
    return 1;
  }
  printAssessment(assess(project, { force: true }), io);
  return 0;
}

function runAssess(project, argv, io) {
  const { options, rest } = parseArgs(argv, { reviewed: "flag", force: "flag" });
  noArguments(rest);
  printAssessment(
    assess(project, { reviewed: options.reviewed === true, force: options.force === true }),
    io,
  );
  return 0;
}

async function runCompose(project, argv, io) {
  const { options, rest } = parseArgs(argv, COMPOSE_SPEC);
  noArguments(rest);
  printComposed(await composeTeam(project, composeOptions(options)), io);
  return 0;
}

function printStatus(state, io) {
  const { team, stories, budget, rescale, git } = state;
  if (!team) io.out(`team: none (assessment: ${state.assessment})\n`);
  else {
    io.out(
      `team: v${team.version}, ${team.phase}, tier ${team.tier}, ceremony ${team.ceremony} (${team.workflow})\n`,
    );
    io.out(`instances: ${team.instances.map((i) => `${i.name} [${i.reasoning}]`).join(", ")}\n`);
    io.out(`gates: ${team.gates.join(", ") || "none"}\n`);
    io.out(
      `budget: ${budget.used} / ${budget.cap} tokens (${percent(budget.ratio)}), ${budget.level}\n`,
    );
  }
  const counts = Object.entries(stories.counts).map(([status, n]) => `${n} ${status}`);
  io.out(`stories: ${stories.planned} planned${counts.length ? `; ${counts.join(", ")}` : ""}\n`);
  for (const s of stories.open)
    io.out(`  ${s.id} ${s.status} ${s.owner} (review rounds ${s.rounds})\n`);
  for (const r of rescale.reasons) io.out(`rescale: ${r.text}${r.seen ? " (checked)" : ""}\n`);
  if (git.uncommitted) io.out(`git: ${git.uncommitted} uncommitted change(s)\n`);
  if (git.unsaved) io.out(`git: ${git.unsaved} commit(s) not saved to GitHub yet\n`);
  io.out(`next: ${state.next}\n`);
}

function runStatus(project, argv, io) {
  const { options, rest } = parseArgs(argv, { json: "flag" });
  noArguments(rest);
  const state = teamStatus(project);
  if (options.json) io.out(`${JSON.stringify(state, null, 2)}\n`);
  else printStatus(state, io);
  return 0;
}

async function runRescale(project, argv, io) {
  const { options, rest } = parseArgs(argv, { ...COMPOSE_SPEC, check: "flag", json: "flag" });
  noArguments(rest);
  if (!project.team()) throw new Error(`${TEAM_FILE} is missing; run team compose first`);
  if (options.check) {
    const result = rescaleCheck(project, { acknowledge: true });
    if (options.json) io.out(`${JSON.stringify(result, null, 2)}\n`);
    else {
      for (const r of result.reasons)
        io.out(`rescale: ${r.text} [${r.trigger}]${r.seen ? " (checked before)" : ""}\n`);
      const versionOnly =
        result.reasons.length > 0 &&
        result.reasons.every((r) => r.key.startsWith("composer:harness:"));
      io.out(
        versionOnly
          ? "next: run `npm run team -- rescale` to record the current harness version\n"
          : result.reasons.length
            ? "next: re-review the assessment with the scope-assessment skill (actual stories, open changes-requested, budget), run `npm run team -- assess --reviewed`, then `npm run team -- rescale`\n"
            : "rescale: no reason to rescale\n",
      );
    }
    return 0;
  }
  const trigger = options.trigger ?? rescaleCheck(project).suggest ?? "manual";
  printComposed(await composeTeam(project, { ...composeOptions(options), trigger }), io);
  return 0;
}

function runUsage(project, argv, io) {
  const { options, rest } = parseArgs(argv, {
    tokens: "value",
    role: "value",
    story: "value",
    calibration: "flag",
    json: "flag",
  });
  noArguments(rest);
  const recording = ["tokens", "role", "story"].some((key) => key in options);
  if (recording) {
    if (!("tokens" in options && "role" in options))
      throw new UsageError("usage needs --tokens and --role together");
    const entry = recordUsage(project, options);
    io.out(`usage: recorded ${entry.tokens} tokens for ${entry.role} on ${entry.story}\n`);
  }
  if (options.calibration) {
    io.out(calibration(project));
    return 0;
  }
  const team = project.team();
  if (!team) throw new Error(`${TEAM_FILE} is missing; there is no budget yet`);
  const budget = budgetOf(team, readUsage(project));
  if (options.json) io.out(`${JSON.stringify(budget, null, 2)}\n`);
  else
    io.out(
      `usage: ${budget.used} / ${budget.cap} tokens (${percent(budget.ratio)}), ${budget.level}\n`,
    );
  return 0;
}

async function runRefresh(project, argv, io) {
  noArguments(parseArgs(argv, {}).rest);
  const result = await refreshTeam(project);
  if (!result.team) {
    io.out(`refresh: no ${TEAM_FILE}; nothing to refresh\n`);
    return 0;
  }
  io.out(`refresh: ${AGENTS_DIR} rewritten from the catalog for team v${result.team.version}\n`);
  for (const file of result.removed) io.out(`  removed: ${file}\n`);
  return 0;
}

const SUBCOMMANDS = {
  start: runStart,
  assess: runAssess,
  compose: runCompose,
  status: runStatus,
  rescale: runRescale,
  usage: runUsage,
  refresh: runRefresh,
};

export async function runTeam(project, argv, io) {
  const [sub, ...rest] = argv;
  if (!sub || sub === "help" || sub === "--help") {
    io.out(TEAM_USAGE);
    return sub ? 0 : 2;
  }
  const handler = SUBCOMMANDS[sub];
  if (!handler) throw new UsageError(`unknown team subcommand ${sub}`);
  return handler(project, rest, io);
}

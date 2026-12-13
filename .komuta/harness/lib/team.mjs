import { spawnSync } from "node:child_process";
import {
  ASSESSMENT_BODY,
  assessRequest,
  detectInjection,
  REQUEST,
  reviewAssessment,
  sameInjection,
} from "./assessor.mjs";
import { compose, INSTANCE_CAPS, sameTeam } from "./composer.mjs";
import { HARNESS, TEAM, WORK } from "./project.mjs";
import { decisionFor, tierFor, total } from "./rubric.mjs";
import { validate } from "./schema.mjs";
import { hasHeader, sync, withHeader } from "./sync.mjs";
import { joinFrontmatter, sha256 } from "./text.mjs";
import { stringify } from "./yaml.mjs";

export const ASSESSMENT = `${TEAM}/assessment.md`;
export const TEAM_FILE = `${TEAM}/team.yaml`;
export const AGENTS_DIR = `${TEAM}/agents`;
export const USAGE_FILE = `${TEAM}/usage.jsonl`;
export const CHECKS_FILE = `${TEAM}/checks.jsonl`;
export const QUESTIONS = `${WORK}/questions.md`;
export const STORIES = `${WORK}/stories`;

const TRIGGERS = [
  "initial",
  "scope-change",
  "budget",
  "review-churn",
  "missing-capability",
  "idle-role",
  "discovery-answered",
  "manual",
];
const CLOSED = new Set(["done", "cancelled"]);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STORY_ID = /^STORY-[0-9]{3,}$/;

export const today = () => new Date().toISOString().slice(0, 10);

export function requestText(project) {
  const text = project.exists(REQUEST) ? project.read(REQUEST) : "";
  if (!text.trim())
    throw new Error(
      `${REQUEST} is missing or empty; write the person's request there word for word first`,
    );
  return text;
}

function schemaErrors(project, name, value) {
  return validate(project.schema(name), value).map((e) => `${e.path} ${e.message}`);
}

function writeChecked(project, name, file, value, content) {
  const errors = schemaErrors(project, name, value);
  if (errors.length) throw new Error(`${file} would be invalid: ${errors.join("; ")}`);
  project.write(file, content);
}

export function assess(project, { reviewed = false, force = false } = {}) {
  const text = requestText(project);
  const existing = project.exists(ASSESSMENT) ? project.document(ASSESSMENT) : null;
  if (reviewed) {
    if (!existing?.data) throw new Error(`${ASSESSMENT} is missing; run team assess first`);
    if (existing.data["request-sha256"] !== sha256(text))
      throw new Error(`${REQUEST} changed after the draft; run team assess again`);
    const data = reviewAssessment(existing.data, text);
    writeChecked(project, "assessment", ASSESSMENT, data, joinFrontmatter(data, existing.body));
    return data;
  }
  if (
    existing?.data?.source === "reviewed" &&
    existing.data["request-sha256"] === sha256(text) &&
    !force
  )
    throw new Error(
      `${ASSESSMENT} is already reviewed for this request; pass --force to replace it with a new draft`,
    );
  const data = assessRequest(text);
  writeChecked(project, "assessment", ASSESSMENT, data, joinFrontmatter(data, ASSESSMENT_BODY));
  return data;
}

export function assessmentState(project) {
  if (!project.exists(REQUEST) || !project.read(REQUEST).trim()) return { state: "no-request" };
  if (!project.exists(ASSESSMENT)) return { state: "no-assessment" };
  const { data } = project.document(ASSESSMENT);
  if (!data || schemaErrors(project, "assessment", data).length) return { state: "invalid", data };
  if (data["request-sha256"] !== sha256(project.read(REQUEST))) return { state: "stale", data };
  const consistent =
    data.total === total(data.scores) &&
    data.tier === tierFor(data.scores) &&
    data.decision === decisionFor(data.scores, data.confidence) &&
    sameInjection(data.injection, detectInjection(project.read(REQUEST)));
  if (!consistent) return { state: "inconsistent", data };
  return { state: data.source, data };
}

const ASSESSMENT_PROBLEMS = {
  "no-assessment": `${ASSESSMENT} is missing; run team assess`,
  invalid: `${ASSESSMENT} does not match its schema; fix it or run team assess --force`,
  stale: `${REQUEST} changed after the assessment; run team assess again`,
  inconsistent: `${ASSESSMENT} total, tier, decision or injection is stale; run team assess --reviewed`,
  heuristic: `${ASSESSMENT} is a heuristic draft; review it with the scope-assessment skill and run team assess --reviewed`,
};

export function loadAssessment(project) {
  const { state, data } = assessmentState(project);
  if (state === "reviewed") return data;
  if (state === "no-request") requestText(project);
  throw new Error(ASSESSMENT_PROBLEMS[state]);
}

export function catalog(project) {
  return new Map(
    project
      .roles()
      .filter((doc) => doc.data?.id)
      .map((doc) => [doc.data.id, doc]),
  );
}

export function instanceContent(doc, role, instance) {
  const data = {
    ...doc.data,
    reasoning: role.reasoning,
    instance: {
      of: role.id,
      name: instance.name,
      ...(instance.context ? { context: instance.context } : {}),
    },
  };
  return withHeader(joinFrontmatter(data, doc.body), doc.file, "markdown");
}

function instanceFiles(team, roles) {
  const files = new Map();
  for (const role of team.roles)
    for (const instance of role.instances)
      files.set(
        `${AGENTS_DIR}/${instance.name}.md`,
        instanceContent(roles.get(role.id), role, instance),
      );
  return files;
}

function writeInstances(project, team, roles) {
  const files = instanceFiles(team, roles);
  const removed = [];
  for (const file of project.list(AGENTS_DIR).filter((f) => f.endsWith(".md"))) {
    if (files.has(file)) continue;
    const text = project.read(file);
    const source = /kaynak: ([^;]+);/.exec(text)?.[1];
    if (!source || !hasHeader(text, source))
      throw new Error(`${file} has no GENERATED header; move it out of ${AGENTS_DIR} first`);
    project.remove(file);
    removed.push(file);
  }
  for (const [file, content] of files)
    if (!project.exists(file) || project.read(file) !== content) project.write(file, content);
  return removed;
}

export function stories(project) {
  return project
    .stories()
    .filter((doc) => doc.data?.id)
    .map((doc) => doc.data);
}

function orphanedStories(project, team) {
  const names = new Set(team.roles.flatMap((role) => role.instances.map((i) => i.name)));
  return stories(project).filter((story) => !CLOSED.has(story.status) && !names.has(story.owner));
}

const IN_REVIEW = new Set(["in-review", "changes-requested"]);

function reviewedStories(project, previous, team) {
  const reviewer = (t) => (t?.roles ?? []).some((role) => role.id === "reviewer");
  if (!reviewer(previous) || reviewer(team)) return [];
  return stories(project).filter(
    (story) =>
      !CLOSED.has(story.status) &&
      (IN_REVIEW.has(story.status) ||
        IN_REVIEW.has(story["blocked-from"]) ||
        story["review-rounds"] > 0),
  );
}

function questionsFile(assessment) {
  const items = assessment["open-questions"].map((q, i) => `${i + 1}. ${q}\n   - Yanıt:`);
  return `# Keşif soruları\n\nKaynak: \`${ASSESSMENT}\`. Soruları kişiyle konuşarak yanıtla. Yanıtları \`${REQUEST}\` sonuna "Yanıtlar" başlığıyla ekle ve \`npm run team -- assess\` çalıştır.\n\n${items.join("\n")}\n`;
}

function defaultTrigger(previous, assessment) {
  if (!previous) return "initial";
  if (previous.phase === "discovery" && assessment.decision === "compose")
    return "discovery-answered";
  return "scope-change";
}

export async function composeTeam(project, options = {}) {
  const { trigger, summary, date = today(), force = false } = options;
  if (trigger !== undefined && !TRIGGERS.includes(trigger))
    throw new Error(`trigger must be one of ${TRIGGERS.join(", ")}`);
  const assessment = loadAssessment(project);
  const previous = project.team();
  const roles = catalog(project);
  const draft = compose(assessment, roles, {
    previous,
    date,
    harness: project.version,
    summary,
    trigger: trigger ?? defaultTrigger(previous, assessment),
  });
  const unchanged = Boolean(previous && sameTeam(previous, draft.team));
  const team = unchanged
    ? { ...previous, harness: project.version, assessment: draft.team.assessment }
    : draft.team;
  const changes = unchanged ? { added: [], removed: [], changed: [] } : draft.changes;
  const orphans = orphanedStories(project, team);
  if (orphans.length && !force)
    throw new Error(
      `open stories would lose their owner: ${orphans.map((s) => `${s.id} (${s.owner})`).join(", ")}; reassign them or pass --force`,
    );
  const reviewed = reviewedStories(project, previous, team);
  if (reviewed.length)
    throw new Error(
      `the team would lose its reviewer while stories are under review: ${reviewed.map((s) => s.id).join(", ")}; finish or cancel them first`,
    );
  const text = stringify(team);
  if (!project.exists(TEAM_FILE) || project.read(TEAM_FILE) !== text)
    writeChecked(project, "team", TEAM_FILE, team, text);
  const removed = writeInstances(project, team, roles);
  const questions = team.phase === "discovery" && !project.exists(QUESTIONS);
  if (questions) project.write(QUESTIONS, questionsFile(assessment));
  const synced = await sync(project);
  return { team, changes, unchanged, removed, questions, synced };
}

export async function refreshTeam(project) {
  const team = project.team();
  if (!team) return { team: null, removed: [], synced: null };
  const removed = writeInstances(project, team, catalog(project));
  const synced = await sync(project);
  return { team, removed, synced };
}

export function readUsage(project) {
  return readJsonl(project, USAGE_FILE);
}

export function recordUsage(project, { tokens, role, story = "none", date = today() }) {
  const count = Number(tokens);
  if (!Number.isInteger(count) || count < 0 || String(tokens).trim() !== String(count))
    throw new Error("--tokens must be a non-negative whole number");
  if (!SLUG.test(role ?? "")) throw new Error("--role must be an instance or role name");
  const team = project.team();
  const known = new Set(
    (team?.roles ?? []).flatMap((r) => [r.id, ...r.instances.map((i) => i.name)]),
  );
  if (team && !known.has(role))
    throw new Error(`--role "${role}" is not a role or instance in ${TEAM_FILE}`);
  if (story !== "none" && !STORY_ID.test(story))
    throw new Error("--story must be STORY-NNN or none");
  const entry = { date, tokens: count, role, story };
  appendJsonl(project, USAGE_FILE, entry);
  return entry;
}

export function budgetOf(team, usage) {
  const used = usage.reduce((sum, entry) => sum + (Number(entry.tokens) || 0), 0);
  const cap = team.budget.tokens;
  const ratio = used / cap;
  let level = "ok";
  if (ratio >= 1) level = "stop";
  else if (ratio >= team.budget["pause-at"]) level = "pause";
  else if (ratio >= team.budget["warn-at"]) level = "warn";
  return { used, cap, ratio, level };
}

export function storyCounts(list) {
  const counts = {};
  for (const story of list) counts[story.status] = (counts[story.status] ?? 0) + 1;
  const planned = list.length - (counts.cancelled ?? 0);
  return { counts, planned, done: counts.done ?? 0 };
}

function readJsonl(project, file) {
  if (!project.exists(file)) return [];
  return project
    .read(file)
    .split("\n")
    .filter((line) => line.trim())
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error(`${file} line ${index + 1} is not JSON`);
      }
    });
}

function appendJsonl(project, file, entry) {
  const previous = project.exists(file) ? project.read(file) : "";
  const separator = previous && !previous.endsWith("\n") ? "\n" : "";
  project.write(file, `${previous}${separator}${JSON.stringify(entry)}\n`);
}

function acknowledged(project, team) {
  return new Set(
    readJsonl(project, CHECKS_FILE)
      .filter((entry) => entry.version === team.version)
      .flatMap((entry) => entry.reasons ?? []),
  );
}

const versionParts = (v) =>
  String(v ?? "")
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);

export const HARNESS_DRIFT = "run team rescale after the harness upgrade";
export const HARNESS_DRIFT_CODE = "harness-drift";

export function newerVersion(a, b) {
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1)
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

const DRIFT = {
  future: (team, _, version) =>
    `team.yaml records harness ${team.harness}, newer than the project's ${version}`,
  harness: (team, _, version) =>
    `the team was composed by harness ${team.harness}, the project now has ${version}`,
  record: (team, data) =>
    `team.yaml records total ${team.assessment.total} and confidence ${team.assessment.confidence}, the reviewed assessment has ${data.total} and ${data.confidence}`,
  team: () => "team compose builds a different team from the reviewed assessment",
};

export function composerDrift(project, team, assessment) {
  if (newerVersion(team.harness, project.version)) return "future";
  if (team.harness !== project.version) return "harness";
  const recorded = team.assessment ?? {};
  if (
    recorded["request-sha256"] !== assessment["request-sha256"] ||
    recorded.total !== assessment.total ||
    recorded.confidence !== assessment.confidence
  )
    return "record";
  const draft = compose(assessment, catalog(project), { previous: team });
  return sameTeam(team, draft.team) ? null : "team";
}

export function rescaleCheck(project, { acknowledge = false, date = today() } = {}) {
  const team = project.team();
  if (!team) return { due: false, reasons: [], suggest: null };
  const list = stories(project);
  const { planned, done } = storyCounts(list);
  const budget = budgetOf(team, readUsage(project));
  const reasons = [];
  const { state, data } = assessmentState(project);
  if (team.assessment["request-sha256"] !== data?.["request-sha256"] || state === "stale")
    reasons.push({
      key: `request:${data?.["request-sha256"] ?? "none"}`,
      trigger: "scope-change",
      text: "the request or assessment changed since compose",
    });
  else if (state === "reviewed" && team.phase === "delivery" && data.tier !== team.tier)
    reasons.push({
      key: `tier:${data.tier}`,
      trigger: "scope-change",
      text: `the reviewed assessment says ${data.tier}, the team is ${team.tier}`,
    });
  else if (state === "reviewed") {
    const drift = composerDrift(project, team, data);
    if (drift)
      reasons.push({
        key: `composer:${drift}:${data.total}:${data.confidence}:${project.version}`,
        trigger: "scope-change",
        text: DRIFT[drift](team, data, project.version),
      });
  }
  if (["inconsistent", "invalid", "heuristic"].includes(state))
    reasons.push({
      key: `assessment:${state}`,
      trigger: "scope-change",
      text: ASSESSMENT_PROBLEMS[state],
    });
  const contexts = data?.["bounded-contexts"]?.length ?? 0;
  const overCap =
    (team.tier === "L" && Math.ceil(contexts / 2) > INSTANCE_CAPS.L.default) ||
    (team.tier === "XL" &&
      (contexts > INSTANCE_CAPS.XL.default ||
        Math.ceil(contexts / 2) > INSTANCE_CAPS.XL["frontend-dev"]));
  if (state === "reviewed" && team.phase === "delivery" && overCap)
    reasons.push({
      key: `instance-cap:${contexts}`,
      trigger: "scope-change",
      text: `${contexts} bounded contexts exceed the ${team.tier} instance caps; merge contexts or raise the tier`,
    });
  if (state === "reviewed" && team.phase === "discovery" && data.decision === "compose")
    reasons.push({
      key: "discovery-answered",
      trigger: "discovery-answered",
      text: "the assessment now decides compose",
    });
  if (planned > 0 && done / planned >= 0.5 && done < planned)
    reasons.push({
      key: "half-done",
      trigger: "scope-change",
      text: `${done} of ${planned} planned stories are done`,
    });
  if (budget.level !== "ok")
    reasons.push({
      key: `budget:${budget.level}`,
      trigger: "budget",
      text: `${Math.round(budget.ratio * 100)}% of the token budget is used`,
    });
  const churn = list.filter((s) => !CLOSED.has(s.status) && s["review-rounds"] >= 2);
  if (churn.length)
    reasons.push({
      key: `churn:${churn.map((s) => s.id).join(",")}`,
      trigger: "review-churn",
      text: `review rounds reached 2 on ${churn.map((s) => s.id).join(", ")}`,
    });
  const seen = acknowledged(project, team);
  for (const reason of reasons)
    reason.seen = !reason.key.startsWith("composer:") && seen.has(reason.key);
  const fresh = reasons.filter((reason) => !reason.seen);
  if (acknowledge && fresh.length)
    appendJsonl(project, CHECKS_FILE, {
      date,
      version: team.version,
      reasons: fresh.map((r) => r.key),
    });
  const order = ["discovery-answered", "budget", "review-churn", "scope-change"];
  const suggest = order.find((t) => reasons.some((r) => r.trigger === t)) ?? null;
  return { due: fresh.length > 0, reasons, suggest };
}

function git(project, args) {
  const result = spawnSync("git", args, { cwd: project.root, encoding: "utf8" });
  return result.status === 0 ? result.stdout : null;
}

export function gitState(project) {
  const status = git(project, ["status", "--porcelain"]);
  const ahead = git(project, ["rev-list", "--count", "@{upstream}..HEAD"]);
  return {
    uncommitted: status === null ? null : status.split("\n").filter(Boolean).length,
    unsaved: ahead === null ? null : Number(ahead.trim()),
  };
}

const NEXT = {
  "no-request": `Write the person's request word for word to ${REQUEST}, then run \`npm run team -- start\`.`,
  "no-assessment": "Run `npm run team -- assess`.",
  stale:
    "The request changed: run `npm run team -- assess`, review it, run `npm run team -- assess --reviewed`, then `npm run team -- rescale`.",
  invalid: `Fix ${ASSESSMENT} or run \`npm run team -- assess --force\`.`,
  inconsistent: "Run `npm run team -- assess --reviewed`.",
  heuristic: `Review ${ASSESSMENT} with the scope-assessment skill, then run \`npm run team -- assess --reviewed\`.`,
  reviewed: "Run `npm run team -- compose`.",
};

export function nextStep(state) {
  if (!state.team) return NEXT[state.assessment];
  if (state.budget.level === "stop") return "The token budget is used up: stop and ask the person.";
  if (state.budget.level === "pause")
    return "90% of the budget is used: start no new story, run `npm run team -- rescale --check` and ask the person how to continue.";
  if (state.rescale.due) return "Run `npm run team -- rescale --check` and act on its reasons.";
  if (state.team.phase === "discovery")
    return `Follow ${HARNESS}/workflows/discovery.md: get ${QUESTIONS} answered, then assess again.`;
  return `Follow ${HARNESS}/workflows/${state.team.ceremony}.md.`;
}

export function teamStatus(project) {
  const team = project.team();
  const assessment = assessmentState(project).state;
  const list = stories(project);
  const state = {
    assessment,
    team: team
      ? {
          version: team.version,
          phase: team.phase,
          tier: team.tier,
          ceremony: team.ceremony,
          workflow: `${HARNESS}/workflows/${team.ceremony}.md`,
          instances: team.roles.flatMap((role) =>
            role.instances.map((i) => ({ name: i.name, role: role.id, reasoning: role.reasoning })),
          ),
          gates: team.gates.map((gate) => `${gate.id} (${gate.approver})`),
        }
      : null,
    stories: {
      ...storyCounts(list),
      open: list
        .filter((s) => !CLOSED.has(s.status))
        .map((s) => ({ id: s.id, status: s.status, owner: s.owner, rounds: s["review-rounds"] })),
    },
    budget: team ? budgetOf(team, readUsage(project)) : null,
    rescale: rescaleCheck(project),
    git: gitState(project),
  };
  state.next = nextStep(state);
  return state;
}

export function calibration(project) {
  const team = project.team();
  if (!team) throw new Error(`${TEAM_FILE} is missing; there is nothing to calibrate`);
  const usage = readUsage(project);
  const list = stories(project);
  const { counts, planned, done } = storyCounts(list);
  const budget = budgetOf(team, usage);
  const rounds = list.reduce((sum, s) => sum + (s["review-rounds"] ?? 0), 0);
  const roles = {};
  for (const entry of usage) roles[entry.role] = (roles[entry.role] ?? 0) + entry.tokens;
  return [
    `## Kalibrasyon — ${today()}`,
    "",
    `- Tahmin: tier ${team.tier}, toplam puan ${team.assessment.total}, güven ${team.assessment.confidence}.`,
    `- Ekip sürümleri: ${team.history.map((h) => `v${h.version} ${h.trigger}`).join(", ")}.`,
    `- Story: ${planned} planlı, ${done} done, ${counts.cancelled ?? 0} cancelled, ${counts.blocked ?? 0} blocked; toplam review turu ${rounds}.`,
    `- Token: ${budget.used} / ${budget.cap} (%${Math.round(budget.ratio * 100)}).`,
    `- Rol başına token: ${
      Object.entries(roles)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([role, tokens]) => `${role} ${tokens}`)
        .join(", ") || "beyan yok"
    }.`,
    "- Sapma: <tahmin ile gerçekleşen arasındaki fark ve hangi boyutun yanlış puanlandığı>",
    "- Öneri: <rubric veya composer için değişiklik önerisi; karar insanındır>",
    "",
  ].join("\n");
}

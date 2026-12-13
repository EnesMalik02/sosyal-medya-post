import { HARNESS, TEAM, WORK } from "./project.mjs";
import { mergeModels } from "./models.mjs";
import { detectInjection, REQUEST, sameInjection } from "./assessor.mjs";
import { decisionFor, tierFor, total } from "./rubric.mjs";
import {
  ALWAYS,
  APP_DEVELOPERS,
  DEVELOPER_SECTION,
  DISCOVERY_ROLES,
  globsOverlap,
} from "./roles.mjs";
import { selfReviewAllowed } from "./composer.mjs";
import { checkSchema, validate as validateSchema } from "./schema.mjs";
import { composerDrift, HARNESS_DRIFT, HARNESS_DRIFT_CODE, newerVersion } from "./team.mjs";
import { matchesAny, sections, sha256, withoutHeader } from "./text.mjs";

export const PROFILE_SECTION = "Yetkinlik profili";
export const PROFILE_LINE_LIMIT = 15;
export const LEVEL_LABELS = {
  junior: "junior",
  mid: "orta",
  senior: "kıdemli",
  principal: "principal",
};
const LANGUAGE_NAMES = { tr: "Türkçe", en: "İngilizce" };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const ROLE_SECTIONS = [
  "Sorumluluk",
  PROFILE_SECTION,
  "Girdi sözleşmesi",
  "Çıktı sözleşmesi",
  "Yapmayacakların",
  "Bitti tanımı",
];
export const STORY_SECTIONS = ["Spec", "Dev notes", "Review", "Security", "QA results"];
const SKILL_KEYS = new Set(["name", "description", "license", "compatibility", "metadata"]);
const SKILL_BODY_LIMIT = 8 * 1024;
const SANDBOX_KEYS = ["develop", "readinessPath", "setup", "version"];
const NEUTRAL_ROOTS = [
  `${HARNESS}/catalog`,
  `${HARNESS}/skills`,
  `${HARNESS}/workflows`,
  `${HARNESS}/assessor`,
  `${HARNESS}/policies`,
  `${HARNESS}/schemas`,
  `${TEAM}/agents`,
];
const NEUTRAL_FILES = [`${TEAM}/team.yaml`];

class Report {
  constructor() {
    this.problems = [];
    this.files = 0;
  }

  add(file, message, code) {
    this.problems.push(code ? { file, message, code } : { file, message });
  }

  schema(project, name, file, value) {
    this.files += 1;
    const errors = validateSchema(project.schema(name), value);
    for (const error of errors) this.add(file, `${error.path} ${error.message}`);
    return errors.length === 0;
  }
}

function attempt(report, file, action) {
  try {
    return action();
  } catch (error) {
    report.add(file, error.message);
    return null;
  }
}

function checkSchemas(project, report) {
  for (const file of project.list(`${HARNESS}/schemas`).filter((f) => f.endsWith(".schema.json"))) {
    attempt(report, file, () => checkSchema(project.json(file)));
  }
}

function missingSections(body, required) {
  const present = sections(body);
  return required.filter((name) => !present.has(name));
}

const isMap = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function checkProfile(file, profile, body, report) {
  const text = sections(body).get(PROFILE_SECTION);
  if (!isMap(profile) || text === undefined) return;
  const where = `"## ${PROFILE_SECTION}"`;
  if (text.split("\n").filter((line) => line.trim()).length > PROFILE_LINE_LIMIT)
    report.add(
      file,
      `${where} must stay within ${PROFILE_LINE_LIMIT} lines; every agent call reads it`,
    );
  const label = LEVEL_LABELS[profile.level];
  if (label && !new RegExp(`\\*\\*Seviye:\\*\\* ${label}(?!\\p{L})`, "u").test(text))
    report.add(file, `${where} must say "**Seviye:** ${label}" as proficiency.level does`);
  for (const [key, name] of Object.entries(LANGUAGE_NAMES)) {
    const cefr = isMap(profile.languages) ? profile.languages[key] : undefined;
    if (typeof cefr === "string" && !text.includes(`${name} ${cefr}`))
      report.add(file, `${where} must say "${name} ${cefr}" as proficiency.languages does`);
  }
  const domains = isMap(profile.domains) ? Object.keys(profile.domains) : [];
  if (!domains.length) report.add(file, "proficiency.domains needs at least one topic");
  for (const key of domains)
    if (!SLUG.test(key)) report.add(file, `proficiency.domains key "${key}" must be a slug`);
  for (const id of Array.isArray(profile.delegates) ? profile.delegates : [])
    if (!text.includes(`\`${id}\``)) report.add(file, `${where} must name the delegate \`${id}\``);
}

function checkRoles(project, report) {
  const roles = new Map();
  for (const file of project.list(`${HARNESS}/catalog/roles`).filter((f) => f.endsWith(".md"))) {
    const doc = attempt(report, file, () => project.document(file));
    if (!doc) continue;
    report.schema(project, "role", file, doc.data);
    if (doc.data?.id !== file.split("/").pop().replace(/\.md$/, ""))
      report.add(file, "id must match the file name");
    for (const name of missingSections(doc.body, ROLE_SECTIONS))
      report.add(file, `missing section "## ${name}"`);
    checkProfile(file, doc.data?.proficiency, doc.body, report);
    if (doc.data?.id) roles.set(doc.data.id, doc.data);
  }
  return roles;
}

function checkSkills(project, report) {
  const names = new Set();
  for (const skill of attempt(report, `${HARNESS}/skills`, () => project.skills()) ?? []) {
    report.files += 1;
    if (!skill.data) {
      report.add(skill.file, "SKILL.md with frontmatter is required");
      continue;
    }
    for (const key of Object.keys(skill.data))
      if (!SKILL_KEYS.has(key)) report.add(skill.file, `frontmatter key "${key}" is not allowed`);
    const { name, description, metadata } = skill.data;
    if (name !== skill.name) report.add(skill.file, "name must match the directory name");
    if (typeof name !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64)
      report.add(skill.file, "name must be 1-64 lowercase letters, digits and single hyphens");
    if (typeof description !== "string" || !description.trim() || description.length > 1024)
      report.add(skill.file, "description must be 1-1024 characters");
    if (
      metadata !== undefined &&
      (metadata === null ||
        typeof metadata !== "object" ||
        Array.isArray(metadata) ||
        Object.values(metadata).some((v) => typeof v !== "string"))
    )
      report.add(skill.file, "metadata must map strings to strings");
    if (Buffer.byteLength(skill.body) > SKILL_BODY_LIMIT)
      report.add(skill.file, "body must stay under 8 KB; move detail to references/");
    names.add(skill.name);
  }
  return names;
}

function checkRoleReferences(roles, skills, report) {
  for (const [id, role] of roles) {
    for (const skill of Array.isArray(role.skills) ? role.skills : []) {
      if (!skills.has(skill))
        report.add(`${HARNESS}/catalog/roles/${id}.md`, `unknown skill "${skill}"`);
    }
    const delegates = role.proficiency?.delegates;
    for (const other of Array.isArray(delegates) ? delegates : []) {
      if (typeof other === "string" && !roles.has(other))
        report.add(`${HARNESS}/catalog/roles/${id}.md`, `delegates to unknown role "${other}"`);
    }
  }
}

function checkTeam(project, roles, report) {
  const file = `${TEAM}/team.yaml`;
  const team = attempt(report, file, () => project.team());
  if (!team) return null;
  if (!report.schema(project, "team", file, team)) return null;
  const names = new Map();
  for (const role of team.roles ?? []) {
    if (!roles.has(role.id)) report.add(file, `role "${role.id}" is not in the catalog`);
    for (const instance of role.instances ?? []) {
      if (names.has(instance.name)) report.add(file, `instance "${instance.name}" is listed twice`);
      names.set(instance.name, role.id);
    }
  }
  checkTeamInvariants(project, team, file, report);
  const history = team.history ?? [];
  history.forEach((entry, index) => {
    if (entry.version !== index + 1)
      report.add(file, `history[${index}] must have version ${index + 1}`);
  });
  if (history.length && team.version !== history.at(-1).version)
    report.add(file, "version must equal the last history version");
  if (history.length) checkHistoryReplay(history, names, file, report);
  checkComposerOutput(project, team, file, report);
  return names;
}

function reviewedAssessment(project) {
  const file = `${TEAM}/assessment.md`;
  if (!project.exists(file) || !project.exists(REQUEST)) return null;
  let data;
  try {
    data = project.document(file).data;
  } catch {
    return null;
  }
  if (!data || validateSchema(project.schema("assessment"), data).length) return null;
  const current =
    data.source === "reviewed" &&
    data["request-sha256"] === sha256(project.read(REQUEST)) &&
    data.total === total(data.scores) &&
    data.tier === tierFor(data.scores) &&
    data.decision === decisionFor(data.scores, data.confidence);
  return current ? data : null;
}

const DRIFT_PROBLEMS = {
  future: "team.yaml records a harness version newer than .komuta/harness/VERSION",
  record:
    "team.yaml records a different assessment than assessment.md; run team rescale (it keeps the team when nothing changes)",
  team: "roles, gates or budget differ from what team compose builds from the reviewed assessment; change the assessment and run team rescale, not team.yaml",
};

function checkComposerOutput(project, team, file, report) {
  if (newerVersion(team.harness, project.version)) return report.add(file, DRIFT_PROBLEMS.future);
  if (team.harness !== project.version)
    return report.add(
      file,
      `team.yaml was composed by harness ${team.harness ?? "(none)"}, the project now has ${project.version}; ${HARNESS_DRIFT}`,
      HARNESS_DRIFT_CODE,
    );
  const assessment = reviewedAssessment(project);
  if (!assessment) return;
  const drift = composerDrift(project, team, assessment);
  if (drift && DRIFT_PROBLEMS[drift]) report.add(file, DRIFT_PROBLEMS[drift]);
}

function checkHistoryReplay(history, names, file, report) {
  const replayed = new Set();
  for (const entry of history) {
    for (const name of entry.added ?? []) replayed.add(name);
    for (const name of entry.removed ?? []) replayed.delete(name);
  }
  for (const name of names.keys())
    if (!replayed.has(name))
      report.add(
        file,
        `instance "${name}" was not added by any history entry; run team compose or rescale`,
      );
  for (const name of replayed)
    if (!names.has(name)) report.add(file, `history adds "${name}" but the team does not list it`);
}

function checkTeamInvariants(project, team, file, report) {
  const ids = new Set((team.roles ?? []).map((role) => role.id));
  if (team.phase === "discovery") {
    for (const id of ids)
      if (!DISCOVERY_ROLES.includes(id))
        report.add(file, `discovery team must not include "${id}"`);
    for (const id of DISCOVERY_ROLES)
      if (!ids.has(id)) report.add(file, `discovery team needs "${id}"`);
    return;
  }
  const selfReview = !ids.has("reviewer") && selfReviewAllowed(reviewedAssessment(project));
  for (const id of ALWAYS)
    if (!ids.has(id) && !(id === "reviewer" && selfReview))
      report.add(
        file,
        id === "reviewer"
          ? 'delivery team needs "reviewer" unless the current reviewed assessment is S without accounts or personal data'
          : `delivery team needs "${id}"`,
      );
  if (!APP_DEVELOPERS.some((id) => ids.has(id)))
    report.add(file, `delivery team needs one of ${APP_DEVELOPERS.join(", ")}`);
}

const INSTANCE_OWN = new Set(["instance", "reasoning"]);

function checkInstanceMatchesRole(file, data, role, report) {
  const keys = new Set([...Object.keys(data), ...Object.keys(role)]);
  for (const key of keys)
    if (!INSTANCE_OWN.has(key) && JSON.stringify(data[key]) !== JSON.stringify(role[key]))
      report.add(
        file,
        `${key} must equal the catalog role "${role.id}"; only instance and reasoning differ`,
      );
}

function checkInstanceBody(file, body, catalogDoc, report) {
  if (catalogDoc && withoutHeader(body).trim() !== catalogDoc.body.trim())
    report.add(file, `body must equal ${catalogDoc.file}; run team compose instead of editing it`);
}

function checkInstances(project, roles, instanceNames, report) {
  const bodies = new Map(project.roles().map((doc) => [doc.data?.id, doc]));
  const docs = project.list(`${TEAM}/agents`).filter((f) => f.endsWith(".md"));
  for (const name of instanceNames?.keys() ?? [])
    if (!docs.includes(`${TEAM}/agents/${name}.md`))
      report.add(
        `${TEAM}/team.yaml`,
        `instance "${name}" has no ${TEAM}/agents/${name}.md; run team refresh`,
      );
  for (const doc of docs) {
    const instance = attempt(report, doc, () => project.document(doc));
    if (!instance) continue;
    report.schema(project, "role", doc, instance.data);
    const name = instance.data?.instance?.name;
    if (!instance.data?.instance) report.add(doc, "instance block is required in team/agents");
    else if (!roles.has(instance.data.instance.of))
      report.add(doc, `instance of unknown role "${instance.data.instance.of}"`);
    else {
      checkInstanceMatchesRole(doc, instance.data, roles.get(instance.data.instance.of), report);
      checkInstanceBody(doc, instance.body, bodies.get(instance.data.instance.of), report);
    }
    if (instanceNames && name && !instanceNames.has(name))
      report.add(doc, `instance "${name}" is not in team.yaml`);
    if (name && doc.split("/").pop() !== `${name}.md`)
      report.add(doc, "file name must be <instance>.md");
  }
}

function checkCycles(graph, report) {
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "open") {
      report.add(`${WORK}/stories/${id}.md`, `dependency cycle: ${[...trail, id].join(" -> ")}`);
      return;
    }
    state.set(id, "open");
    for (const next of graph.get(id) ?? []) visit(next, [...trail, id]);
    state.set(id, "done");
  };
  for (const id of graph.keys()) visit(id, []);
}

function checkStoryFields(file, story, report) {
  const { status } = story;
  const notRequired = story["security-verdict"] === "not-required";
  if (story["security-required"] === true && notRequired)
    report.add(file, "security-required story cannot have security-verdict not-required");
  if (story["security-required"] !== true && story["security-verdict"] && !notRequired)
    report.add(file, "security-verdict must be not-required unless security-required is true");
  const blocked = "blocked-from" in story || "blocked-reason" in story;
  if (
    (status === "blocked") !== blocked ||
    (status === "blocked" && !(story["blocked-from"] && story["blocked-reason"]))
  )
    report.add(
      file,
      "blocked-from and blocked-reason must be present exactly when status is blocked",
    );
  if (
    status === "done" &&
    (story["review-verdict"] !== "approved" ||
      !["approved", "not-required"].includes(story["security-verdict"]))
  )
    report.add(
      file,
      "a done story needs review-verdict approved and an approved or not-required security-verdict",
    );
}

function checkOwner(file, story, ctx, report) {
  if (!ctx.instances) return;
  if (
    story["security-required"] === true &&
    !["done", "cancelled"].includes(story.status) &&
    ![...ctx.instances.values()].includes("reviewer")
  )
    report.add(file, "security-required story needs a reviewer; rescale the team with a reviewer");
  if (
    story["review-rounds"] > 0 &&
    !["done", "cancelled"].includes(story.status) &&
    ![...ctx.instances.values()].includes("reviewer")
  )
    report.add(
      file,
      "a story the reviewer sent back needs the reviewer; rescale the team with one",
    );
  if (!story.owner) return;
  const role = ctx.instances.get(story.owner);
  if (!role) report.add(file, `owner "${story.owner}" is not in team.yaml`);
  else if (role !== story.role)
    report.add(file, `owner "${story.owner}" is an instance of ${role}, not ${story.role}`);
  else if (ctx.roles.get(role)?.["story-section"] !== DEVELOPER_SECTION)
    report.add(file, `role "${role}" cannot own stories`);
}

function checkDisjoint(docs, report) {
  const active = docs.filter((doc) => doc.data?.status === "in-progress");
  for (let i = 0; i < active.length; i += 1) {
    for (const other of active.slice(i + 1)) {
      const clash = active[i].data.files.find((a) =>
        other.data.files.some((b) => globsOverlap(a, b, matchesAny)),
      );
      if (clash)
        report.add(active[i].file, `files overlap with in-progress ${other.data.id} (${clash})`);
    }
  }
}

function checkStories(project, ctx, report) {
  const graph = new Map();
  const known = new Set();
  const docs = [];
  for (const file of project.list(`${WORK}/stories`).filter((f) => f.endsWith(".md"))) {
    const doc = attempt(report, file, () => project.document(file));
    if (!doc) continue;
    const valid = report.schema(project, "story", file, doc.data);
    if (typeof doc.data?.id === "string") known.add(doc.data.id);
    for (const name of missingSections(doc.body, STORY_SECTIONS))
      report.add(file, `missing section "## ${name}"`);
    if (!valid) continue;
    if (doc.data?.id && file.split("/").pop() !== `${doc.data.id}.md`)
      report.add(file, "file name must be <id>.md");
    if (doc.data) {
      checkStoryFields(file, doc.data, report);
      checkOwner(file, doc.data, ctx, report);
    }
    if (doc.data?.id) graph.set(doc.data.id, doc.data["depends-on"] ?? []);
    docs.push(doc);
  }
  for (const doc of docs) {
    for (const dep of doc.data?.["depends-on"] ?? [])
      if (!known.has(dep)) report.add(doc.file, `depends on unknown story ${dep}`);
  }
  checkCycles(graph, report);
  checkDisjoint(
    docs.filter((doc) => Array.isArray(doc.data?.files)),
    report,
  );
}

const EXCERPT_WINDOW = 32;

const folded = (text) => String(text).replace(/\s+/g, " ").trim().toLowerCase();

function excerptText(quoted) {
  let text = quoted;
  try {
    text = JSON.parse(quoted);
  } catch {
    text = quoted;
  }
  return folded(String(text).replace(/\\(.)/g, "$1"));
}

function windows(text) {
  if (text.length <= EXCERPT_WINDOW) return text.length >= 12 ? [text] : [];
  const out = [];
  for (let i = 0; i + EXCERPT_WINDOW <= text.length; i += 1)
    out.push(text.slice(i, i + EXCERPT_WINDOW));
  return out;
}

function checkExcerptsStayPut(file, data, body, report) {
  const needles = (data.injection?.excerpts ?? []).flatMap((e) => windows(excerptText(e)));
  const texts = [
    body,
    ...Object.values(data.scores ?? {}).map((s) => s?.rationale),
    ...(data.risks ?? []),
    ...(data["open-questions"] ?? []),
    ...(data["bounded-contexts"] ?? []).map((c) => c?.summary),
  ].filter((t) => typeof t === "string");
  if (texts.some((text) => needles.some((needle) => folded(text).includes(needle))))
    report.add(file, "an instruction-like excerpt is repeated outside injection.excerpts");
}

function checkAssessment(project, report) {
  const file = `${TEAM}/assessment.md`;
  if (!project.exists(file)) return;
  const doc = attempt(report, file, () => project.document(file));
  if (!doc?.data) return;
  if (!report.schema(project, "assessment", file, doc.data)) return;
  const { scores, confidence } = doc.data;
  if (doc.data.total !== total(scores)) report.add(file, `total must be ${total(scores)}`);
  if (doc.data.tier !== tierFor(scores))
    report.add(file, `tier must be ${tierFor(scores)} for these scores`);
  if (doc.data.decision !== decisionFor(scores, confidence))
    report.add(file, `decision must be ${decisionFor(scores, confidence)}`);
  if (doc.data.injection?.detected === true && !doc.data.injection.excerpts?.length)
    report.add(file, "injection.detected needs at least one excerpt");
  if (
    project.exists(REQUEST) &&
    !sameInjection(doc.data.injection, detectInjection(project.read(REQUEST)))
  )
    report.add(file, `injection must match what ${REQUEST} contains; run team assess --reviewed`);
  checkExcerptsStayPut(file, doc.data, doc.body, report);
}

function checkSandbox(project, report) {
  const file = ".komuta/sandbox.json";
  if (!project.exists(file)) return;
  const parsed = attempt(report, file, () => ({ value: project.json(file) }));
  if (!parsed) return;
  const config = parsed.value;
  if (config === null || typeof config !== "object" || Array.isArray(config))
    report.add(file, "must be a JSON object");
  else if (JSON.stringify(Object.keys(config).sort()) !== JSON.stringify(SANDBOX_KEYS))
    report.add(
      file,
      `keys must be exactly ${SANDBOX_KEYS.join(", ")} (the sandbox runtime rejects others)`,
    );
}

function forbiddenTerms(project) {
  const file = `${HARNESS}/adapters/neutrality.json`;
  if (!project.exists(file)) {
    if (project.adapters().length)
      throw new Error("adapters exist but adapters/neutrality.json is missing");
    return [];
  }
  return project.json(file).forbidden.map((term) => ({
    term,
    pattern: new RegExp(
      `(?<![A-Za-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`,
      "i",
    ),
  }));
}

function checkNeutrality(project, report) {
  const terms = attempt(report, `${HARNESS}/adapters`, () => forbiddenTerms(project)) ?? [];
  if (!terms.length) return;
  const files = [
    ...NEUTRAL_ROOTS.flatMap((root) => project.list(root, { recursive: true })),
    ...NEUTRAL_FILES.filter((file) => project.exists(file)),
  ];
  for (const file of files) {
    const text = project.read(file);
    for (const { term, pattern } of terms)
      if (pattern.test(text))
        report.add(file, `platform-specific term "${term}" in a neutral file`);
  }
}

function step(report, name, action) {
  try {
    return action();
  } catch (error) {
    report.add(name, `could not be checked: ${error.message}`);
    return undefined;
  }
}

function optionalDocument(project, report, schema, file) {
  if (!project.exists(file) || !project.exists(`${HARNESS}/schemas/${schema}.schema.json`))
    return null;
  const value = attempt(report, file, () => project.yaml(file));
  return value && report.schema(project, schema, file, value) ? value : null;
}

function checkModels(project, report) {
  const base = optionalDocument(project, report, "models", `${HARNESS}/models.yaml`);
  const file = `${TEAM}/models.override.yaml`;
  if (!base || !project.exists(file)) return;
  const override = attempt(report, file, () => project.yaml(file));
  if (!override) return;
  report.schema(project, "models", file, mergeModels(base, override));
}

function checkPolicy(project, report) {
  const file = `${HARNESS}/policies/base.yaml`;
  const policy = optionalDocument(project, report, "policy", file);
  for (const rule of policy?.commands ?? [])
    if ("prefix" in rule === "contains" in rule)
      report.add(file, `command rule "${rule.id}" needs exactly one of prefix or contains`);
  for (const rule of policy?.["protected-text"] ?? []) {
    if (!project.exists(rule.file)) {
      report.add(rule.file, `is missing; it must exist and keep "${rule.text}" (${rule.because})`);
      continue;
    }
    const text = project.read(rule.file).replace(GENERATED_BLOCK, "");
    if (!text.includes(rule.text))
      report.add(
        rule.file,
        `must keep the text "${rule.text}" outside generated blocks (${rule.because})`,
      );
  }
}

const GENERATED_BLOCK =
  /<!-- komuta-agents:begin [a-z0-9-]+ -->[\s\S]*?<!-- komuta-agents:end -->/g;

export const AGENTS_SECTION_LIMIT = 2048;

function checkAgentsSection(project, report) {
  if (!project.exists("AGENTS.md")) return;
  const text = project.read("AGENTS.md");
  const start = text.indexOf("<!-- komuta-agents:begin agent-team -->");
  if (start === -1) return;
  const end = text.indexOf("<!-- komuta-agents:end -->", start);
  const size = Buffer.byteLength(text.slice(start, end === -1 ? undefined : end), "utf8");
  if (size > AGENTS_SECTION_LIMIT)
    report.add(
      "AGENTS.md",
      `the agent-team section is ${size} bytes; the limit is ${AGENTS_SECTION_LIMIT}`,
    );
}

export function validateProject(project) {
  const report = new Report();
  step(report, `${HARNESS}/schemas`, () => checkSchemas(project, report));
  const roles =
    step(report, `${HARNESS}/catalog/roles`, () => checkRoles(project, report)) ?? new Map();
  const skills = step(report, `${HARNESS}/skills`, () => checkSkills(project, report)) ?? new Set();
  step(report, `${HARNESS}/catalog/roles`, () => checkRoleReferences(roles, skills, report));
  const instanceNames = step(report, `${TEAM}/team.yaml`, () => checkTeam(project, roles, report));
  step(report, `${TEAM}/agents`, () => checkInstances(project, roles, instanceNames, report));
  step(report, `${WORK}/stories`, () =>
    checkStories(project, { instances: instanceNames, roles }, report),
  );
  step(report, `${TEAM}/assessment.md`, () => checkAssessment(project, report));
  step(report, ".komuta/sandbox.json", () => checkSandbox(project, report));
  step(report, `${HARNESS}/adapters`, () => checkNeutrality(project, report));
  step(report, `${HARNESS}/models.yaml`, () => checkModels(project, report));
  step(report, `${HARNESS}/policies/base.yaml`, () => checkPolicy(project, report));
  step(report, "AGENTS.md", () => checkAgentsSection(project, report));
  return report;
}

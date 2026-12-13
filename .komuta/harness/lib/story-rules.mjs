import { APP_DEVELOPERS, DEVELOPER_SECTION, specOwner } from "./roles.mjs";
import { sections, splitFrontmatter } from "./text.mjs";

const OPEN = new Set(["draft", "ready", "in-progress", "in-review", "changes-requested", "qa"]);
const PLANNING = new Set(["orchestrator", "planner", "product-analyst"]);
const PREAMBLE = "\0preamble";

export function hasReviewer(team) {
  return !team || (team.roles ?? []).some((role) => role.id === "reviewer");
}

const UNDER_REVIEW = new Set(["in-review", "changes-requested"]);
const underReview = (data) =>
  UNDER_REVIEW.has(data.status) ||
  (data.status === "blocked" && UNDER_REVIEW.has(data["blocked-from"]));
const securityRequired = (...stories) =>
  stories.some((story) => story.data["security-required"] === true);
const reviewOwner = (ctx, before, after) =>
  ctx.reviewer === false && !securityRequired(before, after)
    ? { instance: before.data.owner }
    : { role: "reviewer" };
const securityReviewOwner = (ctx, before, after) =>
  ctx.security === "reviewer" ? reviewOwner(ctx, before, after) : { role: ctx.security };

export function securityOwner(team) {
  return (team?.roles ?? []).some((role) => role.id === "security-reviewer")
    ? "security-reviewer"
    : "reviewer";
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;

function layout(text) {
  const out = [];
  let fence = null;
  for (const line of text.split("\n")) {
    const marker = FENCE.exec(line)?.[1];
    if (fence) {
      out.push(line);
      if (
        marker &&
        marker[0] === fence[0] &&
        marker.length >= fence.length &&
        !line.trim().slice(marker.length)
      )
        fence = null;
      continue;
    }
    if (marker) fence = marker;
    const plain = line
      .replace(/^(\s*)[*+] /, "$1- ")
      .replace(/\s+/g, " ")
      .trim();
    if (plain) out.push(plain);
  }
  return out.join("\n");
}

const filled = (story, name) => Boolean(story.sections.get(name)?.trim());
const securityDone = (data) => ["approved", "not-required"].includes(data["security-verdict"]);
const rounds = (before, after) => after["review-rounds"] === before["review-rounds"] + 1;

const TRANSITIONS = [
  {
    from: "draft",
    to: "ready",
    who: (a, c) => a.role === c.spec,
    check: (b, n) =>
      (filled(n, "Spec") && n.data.files.length > 0) || "## Spec and files must be filled",
  },
  {
    from: "ready",
    to: "in-progress",
    who: (a, c, n) => a.instance === n.data.owner,
    check: (b, n, c) => {
      const open = (n.data["depends-on"] ?? []).filter((id) => c.status(id) !== "done");
      return !open.length || `depends on stories that are not done: ${open.join(", ")}`;
    },
  },
  {
    from: "in-progress",
    to: "in-review",
    who: (a, c, n) => a.instance === n.data.owner,
    check: (b, n) => filled(n, "Dev notes") || "## Dev notes must be filled",
  },
  {
    from: "in-review",
    to: "in-progress",
    ceremonies: ["quick"],
    who: (a, c, n, b) => c.reviewer === false && a.instance === b.data.owner,
    check: (b, n) =>
      (n.data["review-verdict"] === "pending" &&
        ["pending", "not-required"].includes(n.data["security-verdict"])) ||
      "a self-reviewed story returns to in-progress with pending verdicts",
  },
  {
    from: "in-review",
    to: "changes-requested",
    who: (a, c) => a.role === "reviewer" || a.role === c.security,
    check: (b, n) =>
      (rounds(b.data, n.data) &&
        [n.data["review-verdict"], n.data["security-verdict"]].includes("changes-requested")) ||
      "needs a changes-requested verdict and review-rounds + 1",
  },
  {
    from: "in-review",
    to: "done",
    ceremonies: ["quick"],
    who: (a, c, n, b) => owns(a, reviewOwner(c, b, n)),
    check: (b, n) =>
      (n.data["review-verdict"] === "approved" && securityDone(n.data)) ||
      "needs review-verdict approved and an approved or not-required security-verdict",
  },
  {
    from: "in-review",
    to: "qa",
    ceremonies: ["standard", "full"],
    who: (a) => a.role === "reviewer",
    check: (b, n) =>
      (n.data["review-verdict"] === "approved" && securityDone(n.data)) ||
      "needs review-verdict approved and an approved or not-required security-verdict",
  },
  {
    from: "changes-requested",
    to: "in-progress",
    who: (a, c, n) => a.instance === n.data.owner,
    check: (b, n) =>
      (n.data["review-verdict"] === "pending" &&
        ["pending", "not-required"].includes(n.data["security-verdict"])) ||
      "verdicts must return to pending",
  },
  {
    from: "qa",
    to: "done",
    ceremonies: ["standard", "full"],
    who: (a) => a.role === "qa",
    check: (b, n) => filled(n, "QA results") || "## QA results must be filled",
  },
  {
    from: "qa",
    to: "changes-requested",
    ceremonies: ["standard", "full"],
    who: (a) => a.role === "qa",
    check: (b, n) => rounds(b.data, n.data) || "review-rounds must grow by one",
  },
];

function parseStory(text) {
  const { data, body } = splitFrontmatter(text);
  const map = sections(body);
  map.set(PREAMBLE, body.split(/^## /m)[0].trim());
  return { data: data ?? {}, sections: map };
}

function transitionProblem(actor, ctx, before, after) {
  const from = before.data.status;
  const to = after.data.status;
  if (to === "blocked") {
    if (!OPEN.has(from)) return `cannot block a ${from} story`;
    if (!(actor.instance === after.data.owner || actor.role === "orchestrator"))
      return "only the story owner or the orchestrator blocks a story";
    if (after.data["blocked-from"] !== from || !after.data["blocked-reason"])
      return `blocked-from must be ${from} and blocked-reason must be written`;
    return null;
  }
  if (from === "blocked") {
    if (actor.role !== "orchestrator") return "only the orchestrator unblocks a story";
    if (to !== before.data["blocked-from"])
      return `an unblocked story returns to ${before.data["blocked-from"]}`;
    if ("blocked-from" in after.data || "blocked-reason" in after.data)
      return "unblocking removes blocked-from and blocked-reason";
    return null;
  }
  if (to === "cancelled")
    return actor.role === "orchestrator" && OPEN.has(from)
      ? null
      : "only the orchestrator cancels an open story";
  const rule = TRANSITIONS.find((t) => t.from === from && t.to === to);
  if (!rule) return `${from} -> ${to} is not a valid transition`;
  if (rule.ceremonies && !rule.ceremonies.includes(ctx.ceremony))
    return `${from} -> ${to} is not part of the ${ctx.ceremony} ceremony`;
  if (!rule.who(actor, ctx, after, before))
    return `${actor.instance} may not move a story ${from} -> ${to}`;
  const result = rule.check(before, after, ctx);
  return result === true ? null : result;
}

function sectionOwner(name, before, story, ctx) {
  if (name === "Spec") return { role: ctx.spec };
  if (name === "Dev notes") return { instance: story.data.owner };
  if (name === "Review") return reviewOwner(ctx, before, story);
  if (name === "Security") return securityReviewOwner(ctx, before, story);
  if (name === "QA results") return { role: "qa" };
  return { planning: true };
}

function owns(actor, owner) {
  if (owner.planning) return PLANNING.has(actor.role);
  if (owner.instance) return actor.instance === owner.instance;
  return actor.role === owner.role;
}

const FIELD_OWNERS = {
  "review-verdict": reviewOwner,
  "security-verdict": securityReviewOwner,
};
const TRANSITION_FIELDS = new Set(["status", "review-rounds", "blocked-from", "blocked-reason"]);

function fieldProblems(actor, ctx, before, after) {
  const problems = [];
  const keys = new Set([...Object.keys(before.data), ...Object.keys(after.data)]);
  const reset = before.data.status === "changes-requested" && after.data.status === "in-progress";
  for (const key of keys) {
    if (JSON.stringify(before.data[key]) === JSON.stringify(after.data[key])) continue;
    if (TRANSITION_FIELDS.has(key)) {
      if (before.data.status === after.data.status && key !== "blocked-reason")
        problems.push(`${key} changes only with a status transition`);
      continue;
    }
    if (FIELD_OWNERS[key]) {
      if (reset && after.data[key] === "pending" && actor.instance === after.data.owner) continue;
      const owner = FIELD_OWNERS[key](ctx, before, after);
      if (!owns(actor, owner)) problems.push(`${key} belongs to ${owner.role ?? owner.instance}`);
      continue;
    }
    if (!PLANNING.has(actor.role)) problems.push(`${key} belongs to the planning roles`);
    else if (ctx.reviewer === false && ["owner", "role"].includes(key) && underReview(before.data))
      problems.push(`${key} does not change while the story is under self-review`);
    else if (ctx.reviewer === false && key === "owner" && !ctx.developers.has(after.data.owner))
      problems.push("without a reviewer a story is owned only by a developer instance");
    else if (ctx.reviewer === false && key === "role" && !ctx.developerRoles.has(after.data.role))
      problems.push("without a reviewer a story's role is a developer role");
    else if (ctx.reviewer === false && key === "security-required" && before.data[key] === true)
      problems.push("security-required is cleared only by a team with a reviewer");
  }
  return problems;
}

function sectionProblems(actor, ctx, before, after) {
  const problems = [];
  const names = new Set([...before.sections.keys(), ...after.sections.keys()]);
  for (const name of names) {
    if (layout(before.sections.get(name) ?? "") === layout(after.sections.get(name) ?? ""))
      continue;
    const owner = sectionOwner(name, before, after, ctx);
    if (!owns(actor, owner))
      problems.push(
        `section "${name === PREAMBLE ? "(before the first section)" : name}" belongs to ${owner.instance ?? owner.role ?? "the planning roles"}`,
      );
  }
  return problems;
}

function developerRoles(roles) {
  if (!roles) return new Set(APP_DEVELOPERS);
  return new Set(
    [...roles.entries()]
      .filter(([, role]) => role["story-section"] === DEVELOPER_SECTION)
      .map(([id]) => id),
  );
}

export function storyContext(team, status = () => null, roles = null) {
  const developerIds = developerRoles(roles);
  return {
    ceremony: team?.ceremony ?? null,
    spec: specOwner(team) ?? "orchestrator",
    security: securityOwner(team),
    reviewer: hasReviewer(team),
    developerRoles: developerIds,
    developers: new Set(
      (team?.roles ?? [])
        .filter((role) => developerIds.has(role.id))
        .flatMap((role) => (role.instances ?? []).map((instance) => instance.name)),
    ),
    status,
  };
}

export function checkStoryChange({ actor, ctx, beforeText, afterText }) {
  if (afterText === null) return ["story files are never deleted; cancel the story instead"];
  const after = parseStory(afterText);
  if (beforeText === null) {
    const creators = new Set(["orchestrator", ctx.spec]);
    const problems = [];
    if (!creators.has(actor.role)) problems.push(`${actor.role} may not create stories`);
    if (after.data.status !== "draft") problems.push("a new story starts as draft");
    if (after.data["review-rounds"] !== 0) problems.push("a new story starts with review-rounds 0");
    if (after.data["review-verdict"] !== "pending")
      problems.push("a new story starts with review-verdict pending");
    if (!["pending", "not-required"].includes(after.data["security-verdict"]))
      problems.push("a new story starts with security-verdict pending or not-required");
    if (ctx.reviewer === false && !ctx.developers.has(after.data.owner))
      problems.push("without a reviewer a story is owned only by a developer instance");
    if (ctx.reviewer === false && !ctx.developerRoles.has(after.data.role))
      problems.push("without a reviewer a story's role is a developer role");
    return problems;
  }
  const before = parseStory(beforeText);
  const problems = [];
  if (before.data.id !== after.data.id) problems.push("the story id never changes");
  if (before.data.status !== after.data.status) {
    const problem = transitionProblem(actor, ctx, before, after);
    if (problem) problems.push(problem);
  }
  return [
    ...problems,
    ...fieldProblems(actor, ctx, before, after),
    ...sectionProblems(actor, ctx, before, after),
  ];
}

import { APP_DEVELOPERS, DISCOVERY_ROLES } from "./roles.mjs";
import { score, tierAtLeast } from "./rubric.mjs";

export const BUDGETS = { S: 400000, M: 2000000, L: 6000000, XL: 15000000, discovery: 150000 };
export const WARN_AT = 0.7;
export const PAUSE_AT = 0.9;
export const CEREMONIES = { S: "quick", M: "standard", L: "full", XL: "full" };

const reason = (dimensions, text) => ({ dimensions, text });

function facts(assessment) {
  const s = (name) => score(assessment.scores, name);
  const tier = assessment.tier;
  const contexts = assessment["bounded-contexts"].length;
  const split = (tier === "M" && contexts >= 2) || tierAtLeast(tier, "L");
  const accounts = s("security") >= 2 || (assessment.capabilities ?? []).includes("auth");
  return { s, tier, contexts, split, accounts };
}

export function selfReviewAllowed(assessment) {
  if (!assessment) return false;
  const { tier, accounts } = facts(assessment);
  return tier === "S" && !accounts;
}

export const RULES = [
  {
    id: "orchestrator",
    include: () => true,
    yes: () => reason(["tier"], "Every team has one orchestrator; it is not counted in the size."),
  },
  {
    id: "fullstack-dev",
    include: ({ tier, contexts }) => tier === "S" || (tier === "M" && contexts === 1),
    yes: ({ tier }) =>
      reason(
        ["tier"],
        tier === "S"
          ? "S tier: one developer covers the whole change."
          : "M tier with one bounded context: one developer owns backend and frontend.",
      ),
    no: ({ tier }) =>
      reason(
        ["tier"],
        `${tier} tier with several bounded contexts: backend and frontend are owned separately.`,
      ),
  },
  {
    id: "backend-dev",
    include: ({ split, s }) =>
      split && (s("data") >= 1 || s("integrations") >= 1 || s("domain") >= 1),
    yes: ({ tier }) =>
      reason(
        ["tier", "data", "integrations", "domain"],
        `${tier} tier with server-side data, rules or integrations.`,
      ),
    no: ({ split }) =>
      reason(
        split ? ["data", "integrations", "domain"] : ["tier"],
        split
          ? "No stored data, business rules or integrations to own."
          : "One developer covers the backend at this size.",
      ),
  },
  {
    id: "frontend-dev",
    include: ({ split, s }) => split && s("ui") >= 1,
    yes: ({ tier }) => reason(["tier", "ui"], `${tier} tier with user-facing screens.`),
    no: ({ split }) =>
      reason(
        split ? ["ui"] : ["tier"],
        split ? "No user interface to own." : "One developer covers the frontend at this size.",
      ),
  },
  {
    id: "reviewer",
    include: ({ tier, accounts }) => tier !== "S" || accounts,
    yes: ({ tier }) =>
      tier === "S"
        ? reason(["security"], "Accounts or personal data: the change gets an independent review.")
        : reason(["tier"], "Every change gets an independent review."),
    no: () =>
      reason(
        ["tier", "security"],
        "S tier without accounts or personal data: the developer reviews its own story with the code-review and security-review checklists, and the check gate runs every test.",
      ),
  },
  {
    id: "product-analyst",
    include: ({ tier }) => tierAtLeast(tier, "M"),
    yes: ({ tier }) =>
      reason(["tier"], `${tier} tier: requirements and acceptance criteria need an owner.`),
    no: () => reason(["tier"], "S tier: the orchestrator writes the acceptance criteria."),
  },
  {
    id: "qa",
    include: ({ tier }) => tierAtLeast(tier, "M"),
    yes: ({ tier }) => reason(["tier"], `${tier} tier: a separate QA pass before done.`),
    no: () => reason(["tier"], "S tier: the developer's tests and the review cover the risk."),
  },
  {
    id: "architect",
    include: ({ tier, s }) => tierAtLeast(tier, "L") || s("domain") === 3,
    yes: ({ tier, s }) =>
      tierAtLeast(tier, "L")
        ? reason(["tier"], `${tier} tier: the architecture and its ADRs need an owner.`)
        : reason(["domain"], "Domain 3: the model and its boundaries need an owner."),
    no: () => reason(["tier", "domain"], "Below L tier and domain below 3."),
  },
  {
    id: "planner",
    include: ({ tier }) => tierAtLeast(tier, "L"),
    yes: ({ tier }) => reason(["tier"], `${tier} tier: stories and their order need a planner.`),
    no: () => reason(["tier"], "Below L tier: the analyst or orchestrator writes the stories."),
  },
  {
    id: "devops",
    include: ({ tier, s }) => tierAtLeast(tier, "L") || s("infrastructure") >= 2,
    yes: ({ tier }) =>
      tierAtLeast(tier, "L")
        ? reason(["tier"], `${tier} tier: build and deployment need an owner.`)
        : reason(["infrastructure"], "Infrastructure 2 or more: services beyond the template."),
    no: () => reason(["tier", "infrastructure"], "The template's build and deployment suffice."),
  },
  {
    id: "data-engineer",
    include: ({ tier, s }) => s("data") === 3 || (tierAtLeast(tier, "L") && s("data") >= 2),
    yes: () => reason(["data"], "Data 3, or L tier with data 2: schema and migrations need care."),
    no: () => reason(["data"], "The developers own the data model at this size."),
  },
  {
    id: "security-reviewer",
    include: ({ tier, s }) => s("security") === 3 || (tierAtLeast(tier, "L") && s("security") >= 2),
    yes: () => reason(["security"], "Security 3, or L tier with security 2: a separate sign-off."),
    no: ({ tier, accounts }) =>
      reason(
        ["security"],
        tier === "S" && !accounts
          ? "No accounts or personal data: the developer's security-review checklist covers it."
          : "The reviewer covers security at this size.",
      ),
  },
  {
    id: "ux-designer",
    include: ({ s }) => s("ui") >= 1,
    yes: () =>
      reason(["ui"], "The product has screens: they need a product-specific design brief first."),
    no: () => reason(["ui"], "UI 0: the request has no user interface."),
  },
  {
    id: "tech-writer",
    include: ({ tier, s }) => tier === "XL" || (tierAtLeast(tier, "L") && s("integrations") === 3),
    yes: ({ tier }) =>
      reason(
        tier === "XL" ? ["tier"] : ["integrations"],
        tier === "XL"
          ? "XL tier: users and operators need written guides."
          : "Integrations 3: the integration surface needs documentation.",
      ),
    no: () => reason(["tier", "integrations"], "The developers keep the README current."),
  },
];

const DEVELOPER_GUARANTEE = reason(
  ["tier"],
  "No backend or frontend condition held, so one developer is added: every delivery team builds.",
);

function chunks(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function contextText(names) {
  const text = names.join(", ");
  return text.length <= 80 ? text : `${text.slice(0, 79)}…`;
}

function spread(role, names, count) {
  const groups = Array.from({ length: Math.max(1, Math.min(count, names.length)) }, () => []);
  names.forEach((name, i) => groups[i % groups.length].push(name));
  if (groups.length === 1) return [{ name: role, context: contextText(names) }];
  return groups.map((group) => ({ name: `${role}-${group[0]}`, context: contextText(group) }));
}

export const INSTANCE_CAPS = {
  L: { "frontend-dev": 1, default: 3 },
  XL: { "frontend-dev": 3, default: 6 },
};

export function instancesFor(role, catalogRole, assessment) {
  const names = assessment["bounded-contexts"].map((c) => c.name);
  if (catalogRole?.data?.instances !== "per-bounded-context" || assessment.tier === "S")
    return [{ name: role }];
  const tier = assessment.tier;
  if (tier === "M") return [{ name: role, context: contextText(names) }];
  const cap = INSTANCE_CAPS[tier][role] ?? INSTANCE_CAPS[tier].default;
  const wanted = tier === "L" || role === "frontend-dev" ? chunks(names, 2).length : names.length;
  return spread(role, names, Math.min(cap, wanted));
}

function reasoningFor(id, catalogRole, tier) {
  if (id === "reviewer" && tierAtLeast(tier, "L")) return "high";
  if (id === "product-analyst" && tier === "XL") return "high";
  return catalogRole?.data?.reasoning ?? "standard";
}

function gatesFor(assessment) {
  const gates = [
    {
      id: "production-deploy",
      approver: "human",
      because: "Production deploys always need a person.",
    },
  ];
  if (assessment.decision === "discovery") return gates;
  if (assessment.tier === "XL")
    gates.push({
      id: "architecture-approval",
      approver: "human",
      because: "XL tier: a person approves the architecture before delivery starts.",
    });
  if (score(assessment.scores, "security") === 3)
    gates.push({
      id: "security-signoff",
      approver: "security-reviewer",
      because: "Security 3: the security reviewer signs off every security-required story.",
    });
  return gates;
}

function discoveryTeam(catalog) {
  const roles = DISCOVERY_ROLES.map((id) => ({
    id,
    instances: [{ name: id }],
    reasoning: catalog.get(id)?.data?.reasoning ?? "standard",
    because:
      id === "orchestrator"
        ? reason(["tier"], "Every team has one orchestrator; it is not counted in the size.")
        : reason(["uncertainty"], "Discovery: the analyst turns the open questions into answers."),
  }));
  const excluded = [...catalog.keys()]
    .filter((id) => !DISCOVERY_ROLES.includes(id))
    .sort()
    .map((id) => ({
      id,
      because: reason(
        ["uncertainty"],
        "Decision is discovery: delivery roles wait until the questions are answered.",
      ),
    }));
  return { roles, excluded };
}

function deliveryTeam(assessment, catalog) {
  const ctx = facts(assessment);
  const included = new Map();
  const excluded = [];
  for (const rule of RULES) {
    if (!catalog.has(rule.id)) continue;
    if (rule.include(ctx)) included.set(rule.id, rule.yes(ctx));
    else excluded.push({ id: rule.id, because: rule.no(ctx) });
  }
  if (!APP_DEVELOPERS.some((id) => included.has(id)) && catalog.has("fullstack-dev")) {
    included.set("fullstack-dev", DEVELOPER_GUARANTEE);
    excluded.splice(
      excluded.findIndex((entry) => entry.id === "fullstack-dev"),
      1,
    );
  }
  const roles = [...included].map(([id, because]) => ({
    id,
    instances: instancesFor(id, catalog.get(id), assessment),
    reasoning: reasoningFor(id, catalog.get(id), assessment.tier),
    because,
  }));
  return { roles, excluded };
}

function instanceKey(role, instance) {
  return `${instance.name}|${role.id}|${role.reasoning}|${instance.context ?? ""}`;
}

function changesBetween(previous, roles) {
  const before = new Map();
  for (const role of previous?.roles ?? [])
    for (const instance of role.instances) before.set(instance.name, instanceKey(role, instance));
  const after = new Map();
  for (const role of roles)
    for (const instance of role.instances) after.set(instance.name, instanceKey(role, instance));
  return {
    added: [...after.keys()].filter((name) => !before.has(name)),
    removed: [...before.keys()].filter((name) => !after.has(name)),
    changed: [...after.keys()].filter(
      (name) => before.has(name) && before.get(name) !== after.get(name),
    ),
  };
}

export function compose(assessment, catalog, options = {}) {
  const { previous = null, date, trigger, summary, harness } = options;
  const discovery = assessment.decision === "discovery";
  const { roles, excluded } = discovery
    ? discoveryTeam(catalog)
    : deliveryTeam(assessment, catalog);
  const changes = changesBetween(previous, roles);
  const version = (previous?.version ?? 0) + 1;
  const entry = {
    version,
    date,
    trigger: trigger ?? (previous ? "scope-change" : "initial"),
    summary:
      summary ??
      (discovery
        ? "Discovery team: the request is too uncertain to size a delivery team."
        : `${assessment.tier} tier team from the reviewed assessment (total ${assessment.total}).`),
    ...changes,
  };
  const team = {
    version,
    harness,
    phase: discovery ? "discovery" : "delivery",
    tier: discovery ? "none" : assessment.tier,
    ceremony: discovery ? "discovery" : CEREMONIES[assessment.tier],
    assessment: {
      path: ".komuta/team/assessment.md",
      "request-sha256": assessment["request-sha256"],
      total: assessment.total,
      confidence: assessment.confidence,
    },
    enforcement: previous?.enforcement ?? "strict",
    roles,
    excluded,
    gates: gatesFor(assessment),
    budget: {
      tokens: BUDGETS[discovery ? "discovery" : assessment.tier],
      "warn-at": WARN_AT,
      "pause-at": PAUSE_AT,
    },
    history: [...(previous?.history ?? []), entry],
  };
  return { team, changes };
}

const canonical = (value) =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, canonical(value[key])]),
        )
      : value;

export function sameTeam(a, b) {
  const shape = (team) =>
    JSON.stringify(
      canonical({
        phase: team?.phase,
        tier: team?.tier,
        ceremony: team?.ceremony,
        roles: team?.roles,
        gates: team?.gates,
        budget: team?.budget,
      }),
    );
  return shape(a) === shape(b);
}

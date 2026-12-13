import assert from "node:assert/strict";
import { test } from "node:test";
import { checkStoryChange, securityOwner, storyContext } from "../lib/story-rules.mjs";
import { joinFrontmatter } from "../lib/text.mjs";

const BASE = {
  id: "STORY-001",
  title: "Contact form",
  status: "draft",
  role: "fullstack-dev",
  owner: "fullstack-dev",
  "depends-on": [],
  files: ["frontend/**"],
  "review-rounds": 0,
  "review-verdict": "pending",
  "security-verdict": "not-required",
};

const SECTIONS = {
  Spec: "Form sends mail.",
  "Dev notes": "",
  Review: "",
  Security: "",
  "QA results": "",
};

function text(data = {}, sections = {}) {
  const all = { ...SECTIONS, ...sections };
  const body = Object.entries(all)
    .map(([name, value]) => `## ${name}\n${value}\n`)
    .join("\n");
  return joinFrontmatter({ ...BASE, ...data }, `\n${body}`);
}

const team = (ceremony, extra = []) => ({
  ceremony,
  roles: [
    { id: "orchestrator", instances: [{ name: "orchestrator" }] },
    { id: "fullstack-dev", instances: [{ name: "fullstack-dev" }] },
    { id: "reviewer", instances: [{ name: "reviewer" }] },
    ...extra.map((id) => ({ id, instances: [{ name: id }] })),
  ],
});

const QUICK = storyContext(team("quick"), () => "done");
const STANDARD = storyContext(team("standard", ["product-analyst", "qa"]), () => "done");
const actor = (role, instance = role) => ({ role, instance });

function change(who, before, after, ctx = QUICK) {
  return checkStoryChange({ actor: who, ctx, beforeText: before, afterText: after });
}

test("the spec owner moves draft to ready once Spec and files are filled", () => {
  assert.deepEqual(change(actor("orchestrator"), text(), text({ status: "ready" })), []);
  assert.match(
    change(
      actor("orchestrator"),
      text({}, { Spec: "" }),
      text({ status: "ready" }, { Spec: "" }),
    ).join(),
    /Spec and files/,
  );
  assert.match(
    change(actor("fullstack-dev"), text(), text({ status: "ready" })).join(),
    /may not move/,
  );
  assert.match(
    change(actor("orchestrator"), text(), text({ status: "ready" }), STANDARD).join(),
    /orchestrator may not move/,
  );
  assert.deepEqual(
    change(actor("product-analyst"), text(), text({ status: "ready" }), STANDARD),
    [],
  );
});

test("formatting another role's section is not a change to it", () => {
  const spec = { Spec: "Form sends mail.\nCriteria:\n* one\n* two" };
  const formatted = { Spec: "Form sends mail.\n\nCriteria:\n\n- one\n- two  " };
  const ready = text({ status: "ready" }, spec);
  assert.deepEqual(
    change(actor("fullstack-dev"), ready, text({ status: "in-progress" }, formatted)),
    [],
  );
  assert.match(
    change(
      actor("fullstack-dev"),
      ready,
      text({ status: "in-progress" }, { Spec: "Other." }),
    ).join(),
    /"Spec" belongs to orchestrator/,
  );
});

test("indentation inside another role's code block is a change to it", () => {
  const ready = text({ status: "ready" }, { Spec: "Run:\n\n```\n  npm test\n```" });
  const moved = text({ status: "in-progress" }, { Spec: "Run:\n\n```\nnpm test\n```" });
  assert.match(
    change(actor("fullstack-dev"), ready, moved).join(),
    /"Spec" belongs to orchestrator/,
  );
  const before = text({ status: "ready" }, { Spec: "Example:\n\n````md\n```\n  keep\n````" });
  const after = text({ status: "in-progress" }, { Spec: "Example:\n\n````md\n```\nkeep\n````" });
  const nested = change(actor("fullstack-dev"), before, after);
  assert.match(nested.join(), /"Spec" belongs to orchestrator/);
});

test("only the owner instance starts work, and only after its dependencies are done", () => {
  const ready = text({ status: "ready", "depends-on": ["STORY-002"] });
  const started = text({ status: "in-progress", "depends-on": ["STORY-002"] });
  assert.deepEqual(change(actor("fullstack-dev"), ready, started), []);
  const blocked = storyContext(team("quick"), () => "in-progress");
  assert.match(
    change(actor("fullstack-dev"), ready, started, blocked).join(),
    /not done: STORY-002/,
  );
  assert.match(change(actor("reviewer"), ready, started).join(), /may not move/);
});

test("in-review needs Dev notes, and the reviewer closes a quick story with verdicts", () => {
  const working = text({ status: "in-progress" });
  assert.match(
    change(actor("fullstack-dev"), working, text({ status: "in-review" })).join(),
    /Dev notes/,
  );
  const notes = { "Dev notes": "Added the form." };
  const review = text({ status: "in-review" }, notes);
  assert.deepEqual(
    change(actor("fullstack-dev"), text({ status: "in-progress" }, notes), review),
    [],
  );
  const done = text(
    { status: "done", "review-verdict": "approved" },
    { ...notes, Review: "Fine." },
  );
  assert.deepEqual(change(actor("reviewer"), review, done), []);
  assert.match(
    change(actor("reviewer"), review, text({ status: "done" }, notes)).join(),
    /review-verdict approved/,
  );
  assert.match(
    change(actor("reviewer"), review, done, STANDARD).join(),
    /not part of the standard ceremony/,
  );
});

test("without a reviewer the owner reviews and closes its own quick story", () => {
  const solo = storyContext(
    { ceremony: "quick", roles: team("quick").roles.filter((r) => r.id !== "reviewer") },
    () => "done",
  );
  const notes = { "Dev notes": "Added the form." };
  const review = text({ status: "in-review" }, notes);
  const done = text(
    { status: "done", "review-verdict": "approved" },
    { ...notes, Review: "Code and security checklists applied; no findings." },
  );
  assert.deepEqual(change(actor("fullstack-dev"), review, done, solo), []);
  assert.match(change(actor("orchestrator"), review, done, solo).join(), /may not move/);
  assert.match(
    change(actor("fullstack-dev"), review, done).join(),
    /may not move|belongs to reviewer/,
  );
  assert.match(
    change(actor("fullstack-dev"), review, text({ status: "done" }, notes), solo).join(),
    /review-verdict approved/,
  );
  const handover = text(
    { status: "done", "review-verdict": "approved", owner: "orchestrator" },
    { ...notes, Review: "Approved." },
  );
  assert.match(
    change(actor("orchestrator"), review, handover, solo).join(),
    /may not move|belongs to/,
  );
  const reassigned = text(
    { status: "in-review", owner: "orchestrator", role: "orchestrator" },
    notes,
  );
  assert.match(
    change(actor("orchestrator"), review, reassigned, solo).join(),
    /owner does not change while the story is under self-review/,
  );
  const blockedReview = text(
    { status: "blocked", "blocked-from": "in-review", "blocked-reason": "Waiting." },
    notes,
  );
  assert.match(
    change(
      actor("orchestrator"),
      blockedReview,
      blockedReview.replace("owner: fullstack-dev", "owner: orchestrator"),
      solo,
    ).join(),
    /owner does not change/,
  );
  assert.deepEqual(change(actor("orchestrator"), review, reassigned), []);
  const working = text({ status: "in-progress" }, notes);
  assert.match(
    change(
      actor("orchestrator"),
      working,
      text({ status: "in-progress", owner: "orchestrator", role: "orchestrator" }, notes),
      solo,
    ).join(),
    /owned only by a developer instance[\s\S]*developer role|developer role[\s\S]*developer instance/,
  );
  assert.match(
    change(
      actor("orchestrator"),
      null,
      text({ owner: "orchestrator", role: "orchestrator" }),
      solo,
    ).join(),
    /owned only by a developer instance/,
  );
  assert.deepEqual(change(actor("orchestrator"), null, text(), solo), []);
  const withdrawn = text({ status: "in-progress" }, notes);
  assert.deepEqual(change(actor("fullstack-dev"), review, withdrawn, solo), []);
  assert.match(
    change(actor("fullstack-dev"), review, withdrawn).join(),
    /not a valid transition|may not move/,
  );
  const guarded = { "security-required": true, "security-verdict": "pending" };
  const securityReview = text({ status: "in-review", ...guarded }, notes);
  const securityDone = text(
    { ...guarded, status: "done", "review-verdict": "approved", "security-verdict": "approved" },
    { ...notes, Review: "Approved.", Security: "Approved." },
  );
  assert.match(
    change(actor("fullstack-dev"), securityReview, securityDone, solo).join(),
    /may not move|belongs to reviewer/,
  );
  const cleared = text({ status: "in-review", "security-verdict": "not-required" }, notes);
  assert.match(
    change(actor("orchestrator"), securityReview, cleared, solo).join(),
    /security-required is cleared only by a team with a reviewer/,
  );
  const standardSolo = storyContext(
    { ceremony: "standard", roles: team("standard").roles.filter((r) => r.id !== "reviewer") },
    () => "done",
  );
  assert.match(
    change(actor("fullstack-dev"), review, done, standardSolo).join(),
    /not part of the standard ceremony/,
  );
});

test("changes-requested counts a round and the owner resets the verdicts", () => {
  const notes = { "Dev notes": "Added the form." };
  const review = text({ status: "in-review" }, notes);
  const asked = text(
    { status: "changes-requested", "review-verdict": "changes-requested", "review-rounds": 1 },
    notes,
  );
  assert.deepEqual(change(actor("reviewer"), review, asked), []);
  assert.match(
    change(
      actor("reviewer"),
      review,
      text({ status: "changes-requested", "review-verdict": "changes-requested" }, notes),
    ).join(),
    /review-rounds \+ 1/,
  );
  const back = text({ status: "in-progress", "review-rounds": 1 }, notes);
  assert.deepEqual(change(actor("fullstack-dev"), asked, back), []);
  assert.match(
    change(
      actor("fullstack-dev"),
      asked,
      text(
        { status: "in-progress", "review-rounds": 1, "review-verdict": "changes-requested" },
        notes,
      ),
    ).join(),
    /return to pending/,
  );
});

test("qa closes standard stories after QA results are written", () => {
  const qa = text(
    { status: "qa", "review-verdict": "approved" },
    { "Dev notes": "x", Review: "ok" },
  );
  const done = text(
    { status: "done", "review-verdict": "approved" },
    { "Dev notes": "x", Review: "ok", "QA results": "Passed." },
  );
  assert.deepEqual(change(actor("qa"), qa, done, STANDARD), []);
  assert.match(change(actor("reviewer"), qa, done, STANDARD).join(), /may not move/);
});

test("sections, verdicts and transition fields belong to their owners", () => {
  const working = text({ status: "in-progress" });
  assert.match(
    change(
      actor("reviewer"),
      working,
      text({ status: "in-progress" }, { "Dev notes": "Mine." }),
    ).join(),
    /"Dev notes" belongs to fullstack-dev/,
  );
  assert.match(
    change(
      actor("fullstack-dev"),
      working,
      text({ status: "in-progress" }, { Review: "Self review." }),
    ).join(),
    /"Review" belongs to reviewer/,
  );
  assert.match(
    change(
      actor("fullstack-dev"),
      working,
      text({ status: "in-progress", "review-verdict": "approved" }),
    ).join(),
    /review-verdict belongs to reviewer/,
  );
  assert.match(
    change(
      actor("fullstack-dev"),
      working,
      text({ status: "in-progress", "review-rounds": 3 }),
    ).join(),
    /only with a status transition/,
  );
  assert.match(
    change(actor("fullstack-dev"), working, text({ status: "in-progress", files: ["**"] })).join(),
    /files belongs to the planning roles/,
  );
  assert.deepEqual(
    change(
      actor("orchestrator"),
      working,
      text({ status: "in-progress", files: ["frontend/**", "backend/**"] }),
    ),
    [],
  );
});

test("blocking, unblocking, cancelling and deleting follow the lifecycle", () => {
  const working = text({ status: "in-progress" });
  const blocked = text({
    status: "blocked",
    "blocked-from": "in-progress",
    "blocked-reason": "Waiting for SMTP.",
  });
  assert.deepEqual(change(actor("fullstack-dev"), working, blocked), []);
  assert.match(
    change(actor("fullstack-dev"), working, text({ status: "blocked" })).join(),
    /blocked-from must be/,
  );
  assert.match(
    change(actor("fullstack-dev"), blocked, working).join(),
    /only the orchestrator unblocks/,
  );
  assert.deepEqual(change(actor("orchestrator"), blocked, working), []);
  assert.match(
    change(actor("orchestrator"), blocked, text({ status: "ready" })).join(),
    /returns to in-progress/,
  );
  assert.deepEqual(change(actor("orchestrator"), working, text({ status: "cancelled" })), []);
  assert.match(
    change(actor("fullstack-dev"), working, text({ status: "cancelled" })).join(),
    /only the orchestrator cancels/,
  );
  assert.match(
    change(actor("orchestrator"), text({ status: "done" }), text({ status: "cancelled" })).join(),
    /cancels an open story/,
  );
  assert.match(change(actor("orchestrator"), working, null).join(), /never deleted/);
  assert.match(
    change(actor("orchestrator"), working, text({ status: "in-progress", id: "STORY-009" })).join(),
    /id never changes/,
  );
});

test("new stories start as drafts from the orchestrator or the spec owner", () => {
  assert.deepEqual(change(actor("orchestrator"), null, text()), []);
  assert.deepEqual(change(actor("product-analyst"), null, text(), STANDARD), []);
  const wrong = change(
    actor("fullstack-dev"),
    null,
    text({ status: "ready", "review-rounds": 1 }),
  ).join();
  assert.match(wrong, /may not create stories/);
  assert.match(wrong, /starts as draft/);
  assert.match(wrong, /review-rounds 0/);
});

test("the security owner is the security reviewer when the team has one", () => {
  assert.equal(securityOwner(team("full", ["security-reviewer"])), "security-reviewer");
  assert.equal(securityOwner(team("quick")), "reviewer");
  const full = storyContext(team("full", ["planner", "security-reviewer", "qa"]), () => "done");
  const review = text({ status: "in-review", "security-verdict": "pending" }, { "Dev notes": "x" });
  assert.match(
    change(
      actor("reviewer"),
      review,
      text({ status: "in-review", "security-verdict": "approved" }, { "Dev notes": "x" }),
      full,
    ).join(),
    /security-verdict belongs to security-reviewer/,
  );
  assert.deepEqual(
    change(
      actor("security-reviewer"),
      review,
      text(
        { status: "in-review", "security-verdict": "approved" },
        { "Dev notes": "x", Security: "No issues." },
      ),
      full,
    ),
    [],
  );
});

test("standard and full ceremonies route reviews through qa and the security owner", () => {
  const notes = { "Dev notes": "x" };
  const review = text({ status: "in-review" }, notes);
  const toQa = text({ status: "qa", "review-verdict": "approved" }, { ...notes, Review: "ok" });
  assert.deepEqual(change(actor("reviewer"), review, toQa, STANDARD), []);
  assert.match(change(actor("reviewer"), review, toQa).join(), /not part of the quick ceremony/);
  const back = text(
    { status: "changes-requested", "review-verdict": "approved", "review-rounds": 1 },
    { ...notes, Review: "ok", "QA results": "Fails on Safari." },
  );
  assert.deepEqual(change(actor("qa"), toQa, back, STANDARD), []);
  assert.match(
    change(
      actor("qa"),
      toQa,
      text(
        { status: "changes-requested", "review-verdict": "approved" },
        { ...notes, Review: "ok" },
      ),
      STANDARD,
    ).join(),
    /review-rounds must grow by one/,
  );
  const full = storyContext(team("full", ["planner", "security-reviewer", "qa"]), () => "done");
  const secure = text({ status: "in-review", "security-verdict": "pending" }, notes);
  const asked = text(
    { status: "changes-requested", "security-verdict": "changes-requested", "review-rounds": 1 },
    { ...notes, Security: "Rate limit missing." },
  );
  assert.deepEqual(change(actor("security-reviewer"), secure, asked, full), []);
  assert.match(
    change(actor("reviewer"), secure, asked, full).join(),
    /belongs to security-reviewer/,
  );
});

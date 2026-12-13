import assert from "node:assert/strict";
import { test } from "node:test";
import { decisionFor, DIMENSIONS, tierFor, total } from "../lib/rubric.mjs";

const scores = (values = {}) =>
  Object.fromEntries(
    DIMENSIONS.map((name) => [name, { score: values[name] ?? 0, rationale: "r" }]),
  );

test("bands follow the total", () => {
  assert.equal(tierFor(scores({ functional: 2, domain: 2, ui: 2 })), "S");
  assert.equal(tierFor(scores({ functional: 2, domain: 2, ui: 2, data: 1 })), "M");
  assert.equal(
    tierFor(
      scores({
        functional: 2,
        domain: 2,
        ui: 2,
        data: 2,
        integrations: 2,
        uncertainty: 2,
        security: 2,
      }),
    ),
    "L",
  );
  assert.equal(total(scores({ functional: 2, data: 1 })), 3);
});

test("floors raise the tier", () => {
  assert.equal(tierFor(scores({ ui: 3 })), "M");
  assert.equal(tierFor(scores({ security: 3 })), "L");
  assert.equal(tierFor(scores({ infrastructure: 3 })), "L");
  assert.equal(tierFor(scores({ infrastructure: 3, security: 3, integrations: 3 })), "XL");
});

test("high uncertainty or low confidence means discovery first", () => {
  assert.equal(decisionFor(scores({ uncertainty: 1 }), 0.8), "compose");
  assert.equal(decisionFor(scores({ uncertainty: 2 }), 0.9), "discovery");
  assert.equal(decisionFor(scores(), 0.59), "discovery");
  assert.equal(decisionFor(scores(), 0.6), "compose");
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { checkSchema, validate } from "../lib/schema.mjs";
import { splitFrontmatter } from "../lib/text.mjs";
import { parse } from "../lib/yaml.mjs";
import { example, HARNESS_DIR } from "./helpers.mjs";

const schema = (name) =>
  JSON.parse(readFileSync(join(HARNESS_DIR, "schemas", `${name}.schema.json`), "utf8"));

test("every shipped schema uses only supported keywords", () => {
  for (const name of ["role", "story", "assessment", "team"])
    assert.doesNotThrow(() => checkSchema(schema(name)), name);
});

test("rejects unsupported keywords instead of ignoring them", () => {
  assert.throws(
    () => checkSchema({ type: "object", oneOf: [] }),
    /unsupported schema keyword "oneOf"/,
  );
  assert.throws(() => checkSchema({ properties: { a: { anyOf: [] } } }), /properties\/a/);
});

test("the examples are valid", () => {
  for (const name of ["role", "story", "assessment"]) {
    assert.deepEqual(
      validate(schema(name), splitFrontmatter(example(`${name}.example.md`)).data),
      [],
      name,
    );
  }
  assert.deepEqual(validate(schema("team"), parse(example("team.example.yaml"))), []);
});

test("reports type, enum, pattern, required and extra keys with paths", () => {
  const role = splitFrontmatter(example("role.example.md")).data;
  const broken = {
    ...role,
    reasoning: "max",
    id: "Bad_Id",
    extra: 1,
    permissions: { ...role.permissions, network: "no" },
  };
  delete broken.title;
  const messages = validate(schema("role"), broken).map((e) => `${e.path} ${e.message}`);
  assert.ok(
    messages.some((m) => m.startsWith("$ is missing title")),
    messages.join("\n"),
  );
  assert.ok(messages.some((m) => m.startsWith("$.reasoning must be one of")));
  assert.ok(messages.some((m) => m.startsWith("$.id must match")));
  assert.ok(messages.includes("$.extra is not allowed"));
  assert.ok(messages.includes("$.permissions.network must be boolean"));
});

test("role proficiency uses fixed scales and only the template's stack", () => {
  const role = splitFrontmatter(example("role.example.md")).data;
  const broken = {
    ...role,
    proficiency: {
      ...role.proficiency,
      level: "expert",
      languages: { tr: "native", en: "C2", de: "B1" },
      stack: { typescript: "advanced", graphql: "advanced" },
      domains: { "http-api": "guru" },
      delegates: ["Reviewer"],
    },
    metadata: { source: 1 },
  };
  const messages = validate(schema("role"), broken).map((e) => `${e.path} ${e.message}`);
  for (const expected of [
    "$.proficiency.level must be one of",
    "$.proficiency.languages.tr must be one of",
    "$.proficiency.languages.de is not allowed",
    "$.proficiency.stack.graphql is not allowed",
    "$.proficiency.domains.http-api must be one of",
    "$.proficiency.delegates[0] must match",
    "$.metadata.source must be string",
  ])
    assert.ok(
      messages.some((m) => m.startsWith(expected)),
      `${expected}\n${messages.join("\n")}`,
    );
  const { proficiency, ...withoutProfile } = role;
  assert.ok(proficiency);
  assert.ok(
    validate(schema("role"), withoutProfile).some((e) => e.message === "is missing proficiency"),
  );
});

test("checks array items, uniqueness and numeric bounds", () => {
  const value = {
    type: "array",
    uniqueItems: true,
    maxItems: 2,
    items: { type: "integer", minimum: 1 },
  };
  assert.deepEqual(
    validate(value, [0, 0, 3]).map((e) => e.message),
    [
      "must have at most 2 items",
      "must not contain duplicate items",
      "must be >= 1",
      "must be >= 1",
    ],
  );
});

test("inherited property names are not treated as declared properties", () => {
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: { a: { type: "string" } },
  };
  for (const key of ["constructor", "toString", "hasOwnProperty"])
    assert.equal(validate(schema, { [key]: 1 }).length, 1, key);
});

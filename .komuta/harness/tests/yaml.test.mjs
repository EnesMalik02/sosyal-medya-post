import assert from "node:assert/strict";
import { test } from "node:test";
import { splitFrontmatter } from "../lib/text.mjs";
import { parse, stringify, YamlError } from "../lib/yaml.mjs";
import { example } from "./helpers.mjs";

test("parses block maps, sequences and flow collections", () => {
  const value = parse(
    "a: 1\nb:\n  - x\n  - { k: 2, z: [true, null] }\nc: 'it''s'\nd: \"q: r\" # note\n",
  );
  assert.deepEqual(value, { a: 1, b: ["x", { k: 2, z: [true, null] }], c: "it's", d: "q: r" });
});

test("accepts a sequence at the same indent as its key", () => {
  assert.deepEqual(parse("list:\n- a\n- b\n"), { list: ["a", "b"] });
});

test("reads flow collections split over lines with a trailing comma", () => {
  assert.deepEqual(parse('files:\n  [\n    "a",\n    "b",\n  ]\nx:\n  { k: v }\n'), {
    files: ["a", "b"],
    x: { k: "v" },
  });
});

test("rejects features outside the subset", () => {
  for (const source of [
    "a: |\n  text\n",
    "a: &anchor 1\n",
    "a: *anchor\n",
    "a: !tag x\n",
    "a:\n\t- b\n",
  ])
    assert.throws(() => parse(source), YamlError, source);
});

test("rejects plain scalars that YAML loaders read differently", () => {
  for (const text of [
    "2026-11-25",
    "2026-11-25T10:00:00Z",
    "yes",
    "No",
    "on",
    "OFF",
    "y",
    "017",
    "0o17",
    "0x1F",
    "1e3",
    ".inf",
    "-.Inf",
    ".nan",
    "+1",
    "1:30",
  ])
    assert.throws(() => parse(`a: ${text}\n`), /quote it/, text);
  for (const [text, value] of [
    ["0", 0],
    ["-12", -12],
    ["1.5", 1.5],
    ["10", 10],
    ["v1", "v1"],
    ["yesterday", "yesterday"],
  ])
    assert.equal(parse(`a: ${text}\n`).a, value, text);
  assert.equal(parse('a: "2026-11-25"\n').a, "2026-11-25");
});

test("reports duplicate keys", () => {
  assert.throws(() => parse("a: 1\na: 2\n"), /duplicate key "a"/);
});

test("keeps digit-leading strings as strings through a round trip", () => {
  const value = {
    sha: "0000",
    date: "2026-11-25",
    version: "0.1.0",
    count: 3,
    colon: "a: b",
    empty: "",
    yes: "no",
    plus: "+1",
  };
  const text = stringify(value);
  assert.match(text, /sha: "0000"/);
  assert.deepEqual(parse(text), value);
});

test("round-trips every schema example", () => {
  for (const name of ["role.example.md", "story.example.md", "assessment.example.md"]) {
    const { data } = splitFrontmatter(example(name));
    assert.deepEqual(parse(stringify(data)), data, name);
  }
  const team = parse(example("team.example.yaml"));
  assert.deepEqual(parse(stringify(team)), team);
});

test("rejects scalars that other loaders read as something else", () => {
  for (const text of [
    "a: b: c",
    "a:\n  - - x",
    "a: True",
    "a: NULL",
    "a: Null",
    "a: .5",
    "a: 1.",
    "a: 1_000",
    "a: [x: y]",
    "a: @x",
    "a: `x",
  ])
    assert.throws(() => parse(text), YamlError, text);
});

test("rejects keys that would change an object's prototype", () => {
  for (const key of ["__proto__", "constructor", "prototype"]) {
    assert.throws(() => parse(`${key}: { tools: [x] }`), /is not allowed/);
    assert.throws(() => parse(`a: { ${key}: 1 }`), /is not allowed/);
  }
});

test("stringify quotes what parse would reject unquoted", () => {
  for (const value of ["True", "@x", "1_000", ".5", "a: b"])
    assert.deepEqual(parse(stringify({ v: value })), { v: value });
});

test("rejects complex-key indicators", () => {
  assert.throws(() => parse("a: ? x"), YamlError);
});

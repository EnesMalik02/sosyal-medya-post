import assert from "node:assert/strict";
import { test } from "node:test";
import {
  globMatcher,
  joinFrontmatter,
  matchesAny,
  sections,
  splitFrontmatter,
} from "../lib/text.mjs";

test("splits and joins frontmatter", () => {
  const { data, body } = splitFrontmatter("---\nid: x\nlist: [a]\n---\n\n# Title\n");
  assert.deepEqual(data, { id: "x", list: ["a"] });
  assert.equal(body, "\n# Title\n");
  assert.deepEqual(splitFrontmatter(joinFrontmatter(data, body)), { data, body });
  assert.equal(splitFrontmatter("# no frontmatter\n").data, null);
});

test("collects level-two sections only", () => {
  const map = sections("# T\n\n## Spec\n\ntext\n\n### Acceptance\n\n- a\n\n## Dev notes\n");
  assert.deepEqual([...map.keys()], ["Spec", "Dev notes"]);
  assert.equal(map.get("Spec"), "text\n\n### Acceptance\n\n- a");
  assert.equal(map.get("Dev notes"), "");
});

test("path ownership: ** crosses directories, * and ? do not", () => {
  const cases = [
    ["backend/**", "backend/src/a.ts", true],
    ["backend/**", "backend", false],
    ["backend/**", "frontend/src/a.ts", false],
    ["**/*.test.ts", "a.test.ts", true],
    ["**/*.test.ts", "backend/tests/x/a.test.ts", true],
    ["src/*.ts", "src/a.ts", true],
    ["src/*.ts", "src/x/a.ts", false],
    ["file?.md", "file1.md", true],
    ["file?.md", "file/.md", false],
    [".komuta/work/stories/**", ".komuta/work/stories/STORY-001.md", true],
    ["packages/contracts/src/contact.ts", "packages/contracts/src/contactXts", false],
    ["**", ".env", true],
  ];
  for (const [glob, path, expected] of cases)
    assert.equal(globMatcher(glob).test(path), expected, `${glob} ${path}`);
});

test("matchesAny needs one matching glob", () => {
  assert.equal(matchesAny("frontend/src/a.tsx", ["backend/**", "frontend/**"]), true);
  assert.equal(matchesAny("README.md", ["backend/**", "frontend/**"]), false);
  assert.equal(matchesAny("README.md", []), false);
});

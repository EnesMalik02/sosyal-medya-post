import assert from "node:assert/strict";
import { test } from "node:test";
import { main } from "../lib/cli.mjs";
import { DIRECTION_FILE, DIRECTIONS, drawDirection } from "../lib/direction.mjs";
import { tempProject } from "./helpers.mjs";

function run(argv, cwd) {
  const out = [];
  const err = [];
  return main(argv, { out: (s) => out.push(s), err: (s) => err.push(s) }, cwd).then((code) => ({
    code,
    out: out.join(""),
    err: err.join(""),
  }));
}

test("every direction can be drawn and keeps heading and body fonts apart", () => {
  for (let index = 0; index < DIRECTIONS.length; index++) {
    for (let seed = 0; seed < 40; seed++) {
      let calls = 0;
      const random = (n) => (calls++ === 0 ? index % n : (seed + calls) % n);
      const draw = drawDirection({ random });
      assert.equal(draw.direction, DIRECTIONS[index].id);
      assert.notEqual(draw.heading, draw.body);
      assert.notEqual(draw.body, "unbounded");
      assert.equal(draw.hue === null, !DIRECTIONS[index].hue);
    }
  }
});

test("design-direction draws once, keeps the draw and rerolls only once", async (t) => {
  const p = tempProject(t);
  const first = await run(["design-direction"], p.root);
  assert.equal(first.code, 0, first.err);
  assert.match(first.out, /Yön: /);
  assert.match(first.out, /saved to/);
  const kept = p.json(DIRECTION_FILE);
  const again = await run(["design-direction"], p.root);
  assert.equal(again.code, 0);
  assert.doesNotMatch(again.out, /saved to/);
  assert.deepEqual(p.json(DIRECTION_FILE), kept);
  const reroll = await run(["design-direction", "--reroll"], p.root);
  assert.equal(reroll.code, 0, reroll.err);
  const second = p.json(DIRECTION_FILE);
  assert.notEqual(second.direction, kept.direction);
  assert.equal(second.rerolled, true);
  const third = await run(["design-direction", "--reroll"], p.root);
  assert.equal(third.code, 1);
  assert.match(third.err, /already drawn again once/);
  assert.deepEqual(p.json(DIRECTION_FILE), second);
});

test("design-direction refuses a file it did not write", async (t) => {
  const p = tempProject(t);
  for (const content of ["{", "[]", "null", JSON.stringify({ direction: "nope" })]) {
    p.write(DIRECTION_FILE, content);
    const result = await run(["design-direction"], p.root);
    assert.equal(result.code, 1, content);
    assert.match(result.err, /is not a draw this command wrote/);
    assert.equal(p.read(DIRECTION_FILE), content);
  }
});

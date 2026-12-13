import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { INSTALLED_MARKER, waitForDependencies } from "../lib/deps.mjs";
import { tempProject } from "./helpers.mjs";

function fakeClock() {
  let time = 0;
  const sleeps = [];
  return {
    sleeps,
    now: () => time,
    sleep: async (ms) => {
      sleeps.push(ms);
      time += ms;
    },
  };
}

function withoutSandboxEnv(run) {
  const previous = process.env.KOMUTA_SANDBOX;
  delete process.env.KOMUTA_SANDBOX;
  return run().finally(() => {
    if (previous !== undefined) process.env.KOMUTA_SANDBOX = previous;
  });
}

test("installed dependencies pass at once", async (t) => {
  const project = tempProject(t, { [INSTALLED_MARKER]: "{}\n" });
  const clock = fakeClock();
  assert.equal(
    await waitForDependencies(project, { markers: [project.root], ...clock }),
    "installed",
  );
  assert.deepEqual(clock.sleeps, []);
});

test("outside a sandbox missing dependencies fail without waiting", async (t) => {
  const project = tempProject(t);
  const clock = fakeClock();
  const state = await withoutSandboxEnv(() =>
    waitForDependencies(project, { markers: [], ...clock }),
  );
  assert.equal(state, "missing");
  assert.deepEqual(clock.sleeps, []);
});

test("inside a sandbox the check waits until npm finishes the install", async (t) => {
  const project = tempProject(t);
  const clock = fakeClock();
  const waits = [];
  const sleep = async (ms) => {
    await clock.sleep(ms);
    if (clock.sleeps.length === 3) project.write(INSTALLED_MARKER, "{}\n");
  };
  const state = await waitForDependencies(project, {
    markers: [project.root],
    waitSeconds: 30,
    pollMs: 1000,
    now: clock.now,
    sleep,
    onWait: (s) => waits.push(s),
  });
  assert.equal(state, "installed");
  assert.deepEqual(clock.sleeps, [1000, 1000, 1000]);
  assert.deepEqual(waits, [30]);
});

test("inside a sandbox the wait ends when the install does not finish in time", async (t) => {
  const project = tempProject(t);
  const clock = fakeClock();
  const state = await waitForDependencies(project, {
    markers: [project.root],
    waitSeconds: 5,
    pollMs: 2000,
    ...clock,
  });
  assert.equal(state, "installing");
  assert.deepEqual(clock.sleeps, [2000, 2000, 2000]);
});

test("the KOMUTA_SANDBOX variable alone marks a sandbox", async (t) => {
  const project = tempProject(t);
  const previous = process.env.KOMUTA_SANDBOX;
  process.env.KOMUTA_SANDBOX = "1";
  t.after(() => {
    if (previous === undefined) delete process.env.KOMUTA_SANDBOX;
    else process.env.KOMUTA_SANDBOX = previous;
  });
  const state = await waitForDependencies(project, { markers: [], waitSeconds: 0, ...fakeClock() });
  assert.equal(state, "installing");
});

function trackedProject(t) {
  const project = tempProject(t, { [INSTALLED_MARKER]: "{}\n" });
  const setupMarker = join(project.root, "setup-succeeded");
  project.write(
    ".komuta/sandbox.json",
    JSON.stringify({ setup: `rm -f ${setupMarker} && npm ci && touch ${setupMarker}` }),
  );
  return { project, setupMarker };
}

test("inside a sandbox a stale install waits for the setup of this boot", async (t) => {
  const { project, setupMarker } = trackedProject(t);
  const clock = fakeClock();
  const sleep = async (ms) => {
    await clock.sleep(ms);
    if (clock.sleeps.length === 2) project.write("setup-succeeded", "");
  };
  const state = await waitForDependencies(project, {
    markers: [project.root],
    setupMarker,
    waitSeconds: 30,
    pollMs: 1000,
    now: clock.now,
    sleep,
  });
  assert.equal(state, "installed");
  assert.deepEqual(clock.sleeps, [1000, 1000]);
});

test("a stale install without a setup of this boot is still installing", async (t) => {
  const { project, setupMarker } = trackedProject(t);
  const state = await waitForDependencies(project, {
    markers: [project.root],
    setupMarker,
    waitSeconds: 0,
    ...fakeClock(),
  });
  assert.equal(state, "installing");
});

test("the setup marker counts only inside a sandbox and only when the setup writes it", async (t) => {
  const { project, setupMarker } = trackedProject(t);
  const outside = await withoutSandboxEnv(() =>
    waitForDependencies(project, { markers: [], setupMarker, ...fakeClock() }),
  );
  assert.equal(outside, "installed");
  project.write(".komuta/sandbox.json", JSON.stringify({ setup: "npm ci" }));
  const untracked = await waitForDependencies(project, {
    markers: [project.root],
    setupMarker,
    waitSeconds: 0,
    ...fakeClock(),
  });
  assert.equal(untracked, "installed");
});

test("only a regular file counts as the setup marker", async (t) => {
  const { project, setupMarker } = trackedProject(t);
  project.write("setup-succeeded/inside", "");
  const state = await waitForDependencies(project, {
    markers: [project.root],
    setupMarker,
    waitSeconds: 0,
    ...fakeClock(),
  });
  assert.equal(state, "installing");
});

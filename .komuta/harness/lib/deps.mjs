import { lstatSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { insideSandbox, SANDBOX_MARKERS } from "./sandbox.mjs";

export const INSTALLED_MARKER = "node_modules/.package-lock.json";
export const SETUP_MARKER = "/tmp/komuta-setup-succeeded";
export const DEFAULT_WAIT_SECONDS = 90;

function regularFile(path) {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function setupTracked(project, setupMarker) {
  if (!project.exists(".komuta/sandbox.json")) return false;
  try {
    const setup = project.json(".komuta/sandbox.json").setup;
    return typeof setup === "string" && setup.includes(setupMarker);
  } catch {
    return false;
  }
}

export function dependenciesInstalled(
  project,
  { sandbox = false, setupMarker = SETUP_MARKER } = {},
) {
  if (!project.exists(INSTALLED_MARKER)) return false;
  return !sandbox || !setupTracked(project, setupMarker) || regularFile(setupMarker);
}

export async function waitForDependencies(
  project,
  {
    waitSeconds = DEFAULT_WAIT_SECONDS,
    markers = SANDBOX_MARKERS,
    setupMarker = SETUP_MARKER,
    pollMs = 2000,
    sleep = delay,
    now = Date.now,
    onWait = () => undefined,
  } = {},
) {
  const sandbox = insideSandbox(markers);
  const installed = () => dependenciesInstalled(project, { sandbox, setupMarker });
  if (installed()) return "installed";
  if (!sandbox) return "missing";
  if (waitSeconds > 0) onWait(waitSeconds);
  const deadline = now() + waitSeconds * 1000;
  while (now() < deadline) {
    await sleep(pollMs);
    if (installed()) return "installed";
  }
  return "installing";
}

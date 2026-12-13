// GENERATED — kaynak: .komuta/harness/adapters/opencode/adapter.mjs; elle düzenlemeyin
import { spawnSync } from "node:child_process";

export const KomutaGuard = async ({ directory }) => ({
  "tool.execute.before": async (input, output) => {
    const call = { tool_name: input.tool, tool_input: output.args, cwd: directory };
    const run = spawnSync("node", [".komuta/harness/bin/komuta-agents", "hook"], {
      cwd: directory,
      input: JSON.stringify(call),
      encoding: "utf8",
    });
    if (run.status !== 0) throw new Error(run.stderr.trim() || "Komuta policy refused this tool call.");
  },
});

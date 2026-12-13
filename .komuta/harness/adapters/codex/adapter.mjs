import { HARNESS } from "../../lib/project.mjs";
import {
  brief,
  delegates,
  hookCommand,
  json,
  level,
  tomlMultiline,
  tomlString,
} from "../shared.mjs";

const SKILLS = ".agents/skills";

export function agentToml(ctx, agent) {
  const { model, effort } = level(ctx, "codex", agent.data.reasoning);
  const lines = [
    `name = ${tomlString(agent.name)}`,
    `description = ${tomlString(agent.data.description)}`,
  ];
  if (model !== "inherit") lines.push(`model = ${tomlString(model)}`);
  if (effort) lines.push(`model_reasoning_effort = ${tomlString(effort)}`);
  lines.push(`developer_instructions = ${tomlMultiline(brief(agent, SKILLS))}`);
  return `${lines.join("\n")}\n`;
}

export default {
  id: "codex",
  outputs(ctx) {
    const hook = {
      type: "command",
      command: hookCommand("$(git rev-parse --show-toplevel)", { failClosed: true }),
      timeout: 30,
    };
    return [
      {
        path: ".codex/hooks.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json({
          hooks: { PreToolUse: [{ matcher: "^(Bash|apply_patch)$", hooks: [hook] }] },
        }),
      },
      ...delegates(ctx).map((agent) => ({
        path: `.codex/agents/${agent.name}.toml`,
        source: agent.source,
        content: agentToml(ctx, agent),
      })),
    ];
  },
};

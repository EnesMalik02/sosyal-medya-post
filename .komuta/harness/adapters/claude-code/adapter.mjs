import { HARNESS } from "../../lib/project.mjs";
import {
  brief,
  commandBody,
  commandName,
  commandPatterns,
  delegates,
  frontmatter,
  GENERATED,
  hookCommand,
  json,
  modelOf,
  policyOf,
  rootedGlob,
  skillOutputs,
} from "../shared.mjs";

const SELF = `${HARNESS}/adapters/claude-code/adapter.mjs`;
const SKILLS = ".claude/skills";

export function toolsFor(permissions) {
  const tools = ["Read", "Glob", "Grep"];
  if (permissions.write.length) tools.push("Edit", "Write");
  if (permissions.exec.length) tools.push("Bash");
  if (permissions.network) tools.push("WebFetch", "WebSearch");
  return tools;
}

export function settings(ctx) {
  const policy = policyOf(ctx);
  const deny = [];
  for (const glob of policy.secrets)
    deny.push(`Read(${rootedGlob(glob)})`, `Edit(${rootedGlob(glob)})`);
  for (const glob of [...policy.protected, ...GENERATED]) deny.push(`Edit(${rootedGlob(glob)})`);
  deny.push("Edit(/.git/**)");
  for (const rule of policy.commands)
    for (const pattern of commandPatterns(rule)) deny.push(`Bash(${pattern})`);
  const hook = {
    type: "command",
    command: hookCommand("$CLAUDE_PROJECT_DIR"),
    timeout: 30,
    onFailure: "block",
  };
  return {
    permissions: { deny },
    hooks: {
      PreToolUse: [
        { matcher: "Bash|Read|Edit|Write|MultiEdit|NotebookEdit|Grep|Glob", hooks: [hook] },
      ],
    },
  };
}

function agentFile(ctx, agent) {
  const data = {
    name: agent.name,
    description: agent.data.description,
    tools: toolsFor(agent.data.permissions).join(", "),
  };
  const model = modelOf(ctx, "claude-code", agent.data.reasoning);
  if (model) data.model = model;
  if (agent.data.skills.length) data.skills = agent.data.skills;
  return frontmatter(data, brief(agent, SKILLS));
}

function commandFile(command) {
  const data = { description: command.data?.description ?? commandName(command) };
  if (command.data?.["argument-hint"]) data["argument-hint"] = command.data["argument-hint"];
  return frontmatter(data, commandBody(command, "$ARGUMENTS"));
}

export default {
  id: "claude-code",
  outputs(ctx) {
    const outputs = [
      { path: "CLAUDE.md", source: SELF, content: "@AGENTS.md\n" },
      {
        path: ".claude/settings.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json(settings(ctx)),
      },
      ...skillOutputs(ctx, SKILLS),
    ];
    for (const agent of delegates(ctx))
      outputs.push({
        path: `.claude/agents/${agent.name}.md`,
        source: agent.source,
        content: agentFile(ctx, agent),
      });
    for (const command of ctx.commands)
      outputs.push({
        path: `.claude/commands/${commandName(command)}.md`,
        source: command.file,
        content: commandFile(command),
      });
    return outputs;
  },
};

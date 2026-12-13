import { HARNESS } from "../../lib/project.mjs";
import {
  brief,
  commandBody,
  commandName,
  delegates,
  frontmatter,
  hookCommand,
  json,
  modelOf,
  policyOf,
  tomlMultiline,
  tomlString,
} from "../shared.mjs";

const SELF = `${HARNESS}/adapters/gemini-cli/adapter.mjs`;
const SKILLS = ".agents/skills";

export function toolsFor(permissions) {
  const tools = ["read_file", "read_many_files", "list_directory", "glob", "grep_search"];
  if (permissions.write.length) tools.push("write_file", "replace");
  if (permissions.exec.length) tools.push("run_shell_command");
  if (permissions.network) tools.push("web_fetch", "google_web_search");
  return tools;
}

export function settings(ctx) {
  const exclude = policyOf(ctx)
    .commands.filter((rule) => rule.prefix)
    .map((rule) => `run_shell_command(${rule.prefix})`);
  const hook = {
    name: "komuta-guard",
    type: "command",
    command: hookCommand("$GEMINI_PROJECT_DIR", { failClosed: true }),
    timeout: 30000,
  };
  return {
    context: { fileName: ["AGENTS.md", "GEMINI.md"] },
    tools: { exclude },
    hooks: {
      BeforeTool: [
        {
          matcher:
            "run_shell_command|write_file|replace|read_file|read_many_files|search_file_content|glob",
          hooks: [hook],
        },
      ],
    },
  };
}

function agentFile(ctx, agent) {
  const data = {
    name: agent.name,
    description: agent.data.description,
    tools: toolsFor(agent.data.permissions),
  };
  const model = modelOf(ctx, "gemini-cli", agent.data.reasoning);
  if (model) data.model = model;
  return frontmatter(data, brief(agent, SKILLS));
}

function commandToml(command) {
  const description = command.data?.description ?? commandName(command);
  return `description = ${tomlString(description)}\nprompt = ${tomlMultiline(commandBody(command, "{{args}}"))}\n`;
}

export default {
  id: "gemini-cli",
  outputs(ctx) {
    const outputs = [
      {
        path: "GEMINI.md",
        source: SELF,
        content:
          "Project instructions live in `AGENTS.md`; `.gemini/settings.json` loads it as a context file.\n",
      },
      {
        path: ".gemini/settings.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json(settings(ctx)),
      },
    ];
    for (const agent of delegates(ctx))
      outputs.push({
        path: `.gemini/agents/${agent.name}.md`,
        source: agent.source,
        content: agentFile(ctx, agent),
      });
    for (const command of ctx.commands)
      outputs.push({
        path: `.gemini/commands/${commandName(command)}.toml`,
        source: command.file,
        content: commandToml(command),
      });
    return outputs;
  },
};

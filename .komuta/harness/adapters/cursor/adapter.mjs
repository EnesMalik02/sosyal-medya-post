import { HARNESS } from "../../lib/project.mjs";
import {
  ARGS,
  brief,
  commandName,
  delegates,
  frontmatter,
  GENERATED,
  hookCommand,
  json,
  modelOf,
  policyOf,
} from "../shared.mjs";

const SKILLS = ".agents/skills";

export function shellRule(rule) {
  if (rule.contains) return `Shell(*:*${rule.contains}*)`;
  const [base, ...args] = rule.prefix.split(" ");
  return args.length ? `Shell(${base}:${args.join(" ")}*)` : `Shell(${base})`;
}

export function cliPermissions(ctx) {
  const policy = policyOf(ctx);
  const deny = [];
  for (const glob of policy.secrets) deny.push(`Read(${glob})`, `Write(${glob})`);
  for (const glob of [...policy.protected, ...GENERATED]) deny.push(`Write(${glob})`);
  deny.push("Write(.git/**)");
  for (const rule of policy.commands) deny.push(shellRule(rule));
  return { permissions: { allow: [], deny } };
}

export function hooksFile() {
  const hook = { command: hookCommand(), failClosed: true, timeout: 30 };
  return { version: 1, hooks: { beforeShellExecution: [hook], preToolUse: [hook] } };
}

function agentFile(ctx, agent) {
  const data = {
    name: agent.name,
    description: agent.data.description,
    model: modelOf(ctx, "cursor", agent.data.reasoning) ?? "inherit",
    readonly: agent.data.permissions.write.length === 0,
  };
  return frontmatter(data, brief(agent, SKILLS));
}

function commandFile(command) {
  const title = command.data?.description ? `# ${command.data.description}\n\n` : "";
  const body = command.body.trim().replace(/ ?\(\{\{args\}\}\)| ?\{\{args\}\}/g, "");
  const note = command.body.includes(ARGS)
    ? "\n\nThe text written after the command is its argument; add it to the command above.\n"
    : "\n";
  return `${title}${body}${note}`;
}

export default {
  id: "cursor",
  outputs(ctx) {
    const outputs = [
      {
        path: ".cursor/cli.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json(cliPermissions(ctx)),
      },
      {
        path: ".cursor/hooks.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json(hooksFile()),
      },
    ];
    for (const agent of delegates(ctx))
      outputs.push({
        path: `.cursor/agents/${agent.name}.md`,
        source: agent.source,
        content: agentFile(ctx, agent),
      });
    for (const command of ctx.commands)
      outputs.push({
        path: `.cursor/commands/${commandName(command)}.md`,
        source: command.file,
        content: commandFile(command),
      });
    return outputs;
  },
};

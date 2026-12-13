import { HARNESS } from "../../lib/project.mjs";
import {
  broadGlob,
  brief,
  commandBody,
  commandName,
  commandPatterns,
  delegates,
  frontmatter,
  GENERATED,
  HOOK_BIN,
  json,
  modelOf,
  narrowGlobs,
  policyOf,
} from "../shared.mjs";

const SELF = `${HARNESS}/adapters/opencode/adapter.mjs`;
const SKILLS = ".agents/skills";

const rule = (action, resource, effect) => ({ action, resource, effect });

export function baseRules(ctx, { secretAllow = true } = {}) {
  const policy = policyOf(ctx);
  const rules = [];
  for (const glob of policy.secrets)
    rules.push(rule("read", broadGlob(glob), "deny"), rule("edit", broadGlob(glob), "deny"));
  for (const glob of secretAllow ? policy.secretAllow : [])
    for (const narrow of narrowGlobs(glob)) rules.push(rule("read", narrow, "allow"));
  for (const glob of [...policy.protected, ...GENERATED])
    rules.push(rule("edit", broadGlob(glob), "deny"));
  rules.push(rule("edit", ".git/*", "deny"));
  for (const command of policy.commands)
    for (const pattern of commandPatterns(command)) rules.push(rule("shell", pattern, "deny"));
  return rules;
}

function briefReads(agent) {
  return [
    agent.source,
    "AGENTS.md",
    ".komuta/CONTEXT.md",
    `${HARNESS}/policies/base.yaml`,
    ".komuta/team/team.yaml",
    ".komuta/work/stories/*",
    ...agent.data.skills.map((name) => `${SKILLS}/${name}/*`),
  ];
}

export function agentRules(ctx, agent) {
  const { permissions } = agent.data;
  const rules = [rule("edit", "*", "deny")];
  for (const glob of permissions.write)
    for (const narrow of narrowGlobs(glob)) rules.push(rule("edit", narrow, "allow"));
  const readsAll = permissions.read.includes("**");
  if (!readsAll) {
    rules.push(rule("read", "*", "deny"));
    for (const glob of permissions.read)
      for (const narrow of narrowGlobs(glob)) rules.push(rule("read", narrow, "allow"));
    for (const path of briefReads(agent)) rules.push(rule("read", path, "allow"));
    rules.push(rule("grep", "*", "deny"));
  }
  if (!permissions.exec.length) rules.push(rule("shell", "*", "deny"));
  if (!permissions.network)
    rules.push(rule("webfetch", "*", "deny"), rule("websearch", "*", "deny"));
  return [...rules, ...baseRules(ctx, { secretAllow: readsAll })];
}

export const PLUGIN = `import { spawnSync } from "node:child_process";

export const KomutaGuard = async ({ directory }) => ({
  "tool.execute.before": async (input, output) => {
    const call = { tool_name: input.tool, tool_input: output.args, cwd: directory };
    const run = spawnSync("node", ["${HOOK_BIN}", "hook"], {
      cwd: directory,
      input: JSON.stringify(call),
      encoding: "utf8",
    });
    if (run.status !== 0) throw new Error(run.stderr.trim() || "Komuta policy refused this tool call.");
  },
});
`;

function agentFile(ctx, agent) {
  const data = {
    description: agent.data.description,
    mode: "subagent",
    permissions: agentRules(ctx, agent),
  };
  const model = modelOf(ctx, "opencode", agent.data.reasoning);
  if (model) data.model = model;
  return frontmatter(data, brief(agent, SKILLS));
}

function commandFile(command) {
  return frontmatter(
    { description: command.data?.description ?? commandName(command) },
    commandBody(command, "$ARGUMENTS"),
  );
}

export default {
  id: "opencode",
  outputs(ctx) {
    const outputs = [
      {
        path: "opencode.json",
        source: `${HARNESS}/policies/base.yaml`,
        content: json({ $schema: "https://opencode.ai/config.json", permissions: baseRules(ctx) }),
      },
    ];
    outputs.push({ path: ".opencode/plugins/komuta-guard.js", source: SELF, content: PLUGIN });
    for (const agent of delegates(ctx))
      outputs.push({
        path: `.opencode/agents/${agent.name}.md`,
        source: agent.source,
        content: agentFile(ctx, agent),
      });
    for (const command of ctx.commands)
      outputs.push({
        path: `.opencode/commands/${commandName(command)}.md`,
        source: command.file,
        content: commandFile(command),
      });
    return outputs;
  },
};

import { HARNESS, TEAM } from "../lib/project.mjs";
import { specOwner } from "../lib/roles.mjs";
import { joinFrontmatter, withoutHeader } from "../lib/text.mjs";

export const ARGS = "{{args}}";

export const GENERATED = [
  ".agents/**",
  ".claude/**",
  ".codex/**",
  ".cursor/**",
  ".gemini/**",
  ".opencode/**",
  "CLAUDE.md",
  "GEMINI.md",
  "opencode.json",
  ".komuta/team/generated.json",
];

const TEXT = new Set([
  "md",
  "mdc",
  "txt",
  "json",
  "yaml",
  "yml",
  "toml",
  "sh",
  "py",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "jsx",
  "html",
  "htm",
  "css",
]);

export function isText(path) {
  const name = path.split("/").pop();
  return name.includes(".") && TEXT.has(name.split(".").pop().toLowerCase());
}

export const SECTION_HEADINGS = {
  spec: "Spec",
  "dev-notes": "Dev notes",
  review: "Review",
  security: "Security",
  "qa-results": "QA results",
};

export function frontmatter(data, body) {
  return joinFrontmatter(data, body.trimStart());
}

export function skillOutputs(ctx, root) {
  const outputs = [];
  for (const skill of ctx.skills) {
    if (!skill.data) continue;
    for (const file of skill.files) {
      const path = `${root}/${skill.name}/${file.slice(skill.dir.length + 1)}`;
      outputs.push(
        isText(file)
          ? { path, source: file, content: ctx.project.read(file) }
          : { path, source: file, content: ctx.project.bytes(file), encoding: "base64" },
      );
    }
  }
  return outputs;
}

export function delegates(ctx) {
  return ctx.instances
    .filter((doc) => doc.data?.instance && doc.data.kind !== "orchestrator")
    .map((doc) => ({
      name: doc.data.instance.name,
      source: doc.file,
      data: doc.data,
      body: withoutHeader(doc.body),
      specOwner: specOwner(ctx.team),
    }));
}

export function level(ctx, platform, reasoning) {
  return ctx.models.platforms?.[platform]?.[reasoning] ?? { model: "inherit" };
}

export function modelOf(ctx, platform, reasoning) {
  const model = level(ctx, platform, reasoning).model;
  return model === "inherit" ? null : model;
}

const code = (items) => items.map((item) => `\`${item}\``).join(", ");

function sectionLine(agent) {
  const section = SECTION_HEADINGS[agent.data["story-section"]];
  if (!section) return "story'ye yazmazsın";
  if (section !== "Spec") return `yalnız **${section}**`;
  if (!agent.specOwner)
    return "yalnız **Spec**, ve yalnız ceremony'nin Spec sahibiysen (quick: `orchestrator`, standard: `product-analyst`, full: `planner`)";
  return agent.specOwner === agent.data.instance.of
    ? "yalnız **Spec**; bu ekibin ceremony'sinde Spec sahibi sensin"
    : `story'ye yazmazsın; bu ekibin ceremony'sinde Spec sahibi \`${agent.specOwner}\``;
}

export function brief(agent, skillRoot) {
  const { data } = agent;
  const lines = [
    "## Komuta çalışma sözleşmesi",
    "",
    `Bu dosya \`${agent.source}\` kaynağından üretilir. Her görevden önce o dosyayı ve üzerinde çalıştığın story'yi yeniden oku; önceki görevlerin notlarına dayanma.`,
    "",
    `- Rol: \`${data.instance.of}\`, örnek: \`${data.instance.name}\`${data.instance.context ? `, bağlam: ${data.instance.context}` : ""}.`,
    `- Yazma alanı: ${data.permissions.write.length ? code(data.permissions.write) : "yok, yalnız okursun"}. Story'li işte yalnız story'nin \`files\` listesindeki yollara yaz.`,
    `- Story bölümü: ${sectionLine(agent)}.`,
    `- Komutlar: ${data.permissions.exec.length ? code(data.permissions.exec) : "yok"}. Web araçları (sayfa getirme, arama): ${data.permissions.network ? "açık" : "kapalı"}; kabuk komutları ağa çıkabilir.`,
  ];
  if (data.skills.length)
    lines.push(
      `- Skill'ler: ${data.skills.map((name) => `\`${name}\` (\`${skillRoot}/${name}/SKILL.md\`)`).join(", ")}.`,
    );
  lines.push(
    "- Commit'i yalnız `node .komuta/harness/bin/komuta-agents commit` ile at. `git push` kullanma; GitHub'a kaydı platform yapar.",
    `- Politika: \`${HARNESS}/policies/base.yaml\`. Ekip: \`${TEAM}/team.yaml\`.`,
  );
  return `${agent.body.trimEnd()}\n\n${lines.join("\n")}\n`;
}

export function commandBody(command, placeholder) {
  return command.body.trim().split(ARGS).join(placeholder) + "\n";
}

export function commandName(command) {
  return command.file.split("/").pop().replace(/\.md$/, "");
}

export function policyOf(ctx) {
  const policy = ctx.policy ?? {};
  return {
    secrets: policy["secret-files"] ?? [],
    secretAllow: policy["secret-allow"] ?? [],
    protected: (policy.protected ?? []).map((rule) => rule.glob),
    commands: policy.commands ?? [],
  };
}

export function rootedGlob(glob) {
  return `/${glob}`;
}

export function broadGlob(glob) {
  return glob
    .replace(/\*\*\//g, "*")
    .replace(/\/\*\*/g, "/*")
    .replace(/\*\*/g, "*");
}

function expandSegments(glob) {
  if (glob.startsWith("**/"))
    return expandSegments(glob.slice(3)).flatMap((rest) => [rest, `*/${rest}`]);
  const middle = glob.indexOf("/**/");
  if (middle !== -1) {
    const head = glob.slice(0, middle);
    return expandSegments(glob.slice(middle + 4)).flatMap((rest) => [
      `${head}/${rest}`,
      `${head}/*/${rest}`,
    ]);
  }
  return [glob];
}

export function narrowGlobs(glob) {
  if (glob.replace(/\*\*/g, "").includes("*") || glob.includes("?")) return [];
  return expandSegments(glob).map((g) =>
    g === "**" ? "*" : g.endsWith("/**") ? `${g.slice(0, -3)}/*` : g,
  );
}

export function commandPatterns(rule) {
  return rule.prefix ? [`${rule.prefix}*`] : [`*${rule.contains}*`];
}

export const HOOK_BIN = ".komuta/harness/bin/komuta-agents";

export function hookCommand(rootVariable, { failClosed = false } = {}) {
  const command = rootVariable
    ? `node "${rootVariable}/${HOOK_BIN}" hook`
    : `node ${HOOK_BIN} hook`;
  return failClosed ? `${command} || exit 2` : command;
}

export function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function tomlString(text) {
  return JSON.stringify(text);
}

export function tomlMultiline(text) {
  const escaped = text.replace(/\\/g, "\\\\").replace(/"""/g, '""\\"');
  return `"""\n${escaped}"""`;
}

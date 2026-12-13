import { GENERATED } from "../adapters/shared.mjs";
import { parseShell } from "./shell.mjs";
import { matchesAny } from "./text.mjs";

export { GENERATED };

export const SECRET_PATTERNS = [
  { id: "private-key", re: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/ },
  { id: "aws-access-key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/ },
  { id: "slack-token", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { id: "stripe-live-key", re: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "komuta-token", re: /\bkmt_[A-Za-z0-9]{24,}/ },
  { id: "sk-api-key", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/ },
  { id: "jwt", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
];

export function isSecretPath(path, policy) {
  return (
    matchesAny(path, policy["secret-files"] ?? []) &&
    !matchesAny(path, policy["secret-allow"] ?? [])
  );
}

export function protectedRule(path, policy) {
  return (policy.protected ?? []).find((rule) => matchesAny(path, [rule.glob])) ?? null;
}

export function isGenerated(path) {
  return matchesAny(path, GENERATED);
}

export function scanSecrets(added) {
  const findings = [];
  for (const [file, entries] of added)
    for (const { line, text } of entries)
      for (const pattern of SECRET_PATTERNS)
        if (pattern.re.test(text)) findings.push({ file, line, id: pattern.id });
  return findings;
}

function startsWithWord(form, prefix) {
  if (!form.startsWith(prefix)) return false;
  if (form.length === prefix.length || !/[a-z0-9]$/.test(prefix)) return true;
  return /\s/.test(form[prefix.length]);
}

export function commandViolation(command, policy) {
  const { forms, words } = parseShell(String(command));
  const single = words.filter((w) => !/\s/.test(w)).map((w) => w.toLowerCase());
  for (const rule of policy.commands ?? []) {
    const contains = rule.contains?.toLowerCase();
    if (contains && single.some((w) => w.includes(contains))) return rule;
    const prefix = rule.prefix?.toLowerCase();
    if (prefix && forms.some((f) => startsWithWord(f, prefix))) return rule;
  }
  return null;
}

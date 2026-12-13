import { createHash } from "node:crypto";
import { parse, stringify } from "./yaml.mjs";

export function headerText(source) {
  return `GENERATED — kaynak: ${source}; elle düzenlemeyin`;
}

const HEADER_LINE = /^<!-- GENERATED — kaynak: [^\n]*; elle düzenlemeyin -->\n+/;

export function withoutHeader(body) {
  return body.replace(HEADER_LINE, "");
}

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?/;

export function splitFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  const match = FRONTMATTER.exec(normalized);
  if (!match) return { data: null, body: normalized };
  return { data: parse(match[1]), body: normalized.slice(match[0].length) };
}

export function joinFrontmatter(data, body) {
  return `---\n${stringify(data)}---\n${body.startsWith("\n") ? body : `\n${body}`}`;
}

export function sections(body) {
  const result = new Map();
  let current = null;
  let buffer = [];
  const flush = () => {
    if (current !== null) result.set(current, buffer.join("\n").trim());
  };
  for (const line of body.split("\n")) {
    const heading = /^## (.+?)\s*$/.exec(line);
    if (heading) {
      flush();
      current = heading[1];
      buffer = [];
    } else if (current !== null) buffer.push(line);
  }
  flush();
  return result;
}

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

function globSource(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      const slash = glob[i + 2] === "/";
      out += slash ? "(?:.*/)?" : ".*";
      i += slash ? 2 : 1;
    } else if (c === "*") out += "[^/]*";
    else if (c === "?") out += "[^/]";
    else out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return out;
}

const cache = new Map();

export function globMatcher(glob) {
  if (!cache.has(glob)) cache.set(glob, new RegExp(`^${globSource(glob)}$`));
  return cache.get(glob);
}

export function matchesAny(path, globs) {
  return globs.some((glob) => globMatcher(glob).test(path));
}

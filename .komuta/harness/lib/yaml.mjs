export class YamlError extends Error {
  constructor(message, line) {
    super(line ? `line ${line}: ${message}` : message);
    this.name = "YamlError";
  }
}

const UNSUPPORTED = /^(?:[|>][-+0-9]*|[&*!?].*|---|\.\.\.)$/;

function unquoted(text, visit) {
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === "\\" && quote === '"') i += 1;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (visit(c, i)) return i;
  }
  return -1;
}

function stripComment(text) {
  const at = unquoted(text, (c, i) => c === "#" && (i === 0 || /\s/.test(text[i - 1])));
  return (at === -1 ? text : text.slice(0, at)).trimEnd();
}

function flowDepth(text) {
  let depth = 0;
  unquoted(text, (c) => {
    if (c === "[" || c === "{") depth += 1;
    else if (c === "]" || c === "}") depth -= 1;
    return false;
  });
  return depth;
}

function tokenize(source) {
  const lines = [];
  let open = null;
  source.split(/\r?\n/).forEach((raw, index) => {
    if (raw.includes("\t") && /^\s*\t/.test(raw))
      throw new YamlError("tabs are not allowed", index + 1);
    const text = stripComment(raw);
    if (!text.trim()) return;
    if (open) {
      open.text += `${open.text.endsWith("[") || open.text.endsWith("{") ? "" : " "}${text.trim()}`;
      if (flowDepth(open.text) <= 0) open = null;
      return;
    }
    const indent = text.length - text.trimStart().length;
    const entry = { indent, text: text.trim(), line: index + 1 };
    lines.push(entry);
    if (flowDepth(entry.text) > 0) open = entry;
  });
  if (open) throw new YamlError("unterminated flow collection", open.line);
  return lines;
}

const AMBIGUOUS = [
  /^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}(?:[Tt ].*)?$/,
  /^(?:y|n|yes|no|on|off)$/i,
  /^[-+]?0[0-9_]+$/,
  /^[-+]?0[oxb][0-9a-fA-F_]+$/,
  /^[-+]?(?:[0-9][0-9_]*)?\.?[0-9_]*[eE][-+]?[0-9]+$/,
  /^[-+]?\.(?:inf|Inf|INF)$|^\.(?:nan|NaN|NAN)$/,
  /^[-+][0-9]/,
  /^[0-9][0-9_]*(?::[0-5]?[0-9])+(?:\.[0-9_]*)?$/,
  /^(?:true|false|null)$/i,
  /^[-+]?(?:\.[0-9]+|[0-9][0-9_]*\.[0-9_]*|[0-9]+_[0-9_]*)$/,
];

const CANONICAL = /^(?:-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?|true|false|null)$/;
const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function plainScalar(text, line) {
  if (UNSUPPORTED.test(text) || /^[@`%]/.test(text) || text === "-" || text.startsWith("- "))
    throw new YamlError(`unsupported YAML feature "${text}"`, line);
  if (text.includes(": ") || text.endsWith(":"))
    throw new YamlError(`"${text}" looks like a nested mapping; quote it`, line);
  if (AMBIGUOUS.some((pattern) => pattern.test(text)) && !CANONICAL.test(text))
    throw new YamlError(`"${text}" is read differently by YAML loaders; quote it`, line);
  if (text === "null" || text === "~") return null;
  if (text === "true") return true;
  if (text === "false") return false;
  if (/^-?(?:0|[1-9][0-9]*)$/.test(text)) return Number(text);
  if (/^-?(?:0|[1-9][0-9]*)\.[0-9]+$/.test(text)) return Number(text);
  return text;
}

function readQuoted(text, start, line) {
  const quote = text[start];
  let out = "";
  for (let i = start + 1; i < text.length; i += 1) {
    const c = text[i];
    if (quote === "'" && c === "'") {
      if (text[i + 1] === "'") {
        out += "'";
        i += 1;
      } else return { value: out, end: i + 1 };
    } else if (quote === '"' && c === '"') {
      return { value: JSON.parse(`"${out}"`), end: i + 1 };
    } else if (quote === '"' && c === "\\") {
      out += c + text[i + 1];
      i += 1;
    } else out += c;
  }
  throw new YamlError("unterminated string", line);
}

function scalar(text, line) {
  if (text.startsWith('"') || text.startsWith("'")) {
    const { value, end } = readQuoted(text, 0, line);
    if (end !== text.length) throw new YamlError("unexpected text after string", line);
    return value;
  }
  if (text.startsWith("[") || text.startsWith("{")) return parseFlow(text, line);
  return plainScalar(text, line);
}

function parseFlow(text, line) {
  const state = { text, pos: 0, line };
  const value = flowValue(state);
  skipSpace(state);
  if (state.pos !== text.length) throw new YamlError("unexpected text after flow value", line);
  return value;
}

function skipSpace(state) {
  while (state.pos < state.text.length && state.text[state.pos] === " ") state.pos += 1;
}

function flowValue(state) {
  skipSpace(state);
  const c = state.text[state.pos];
  if (c === "[") return flowSequence(state);
  if (c === "{") return flowMapping(state);
  if (c === '"' || c === "'") {
    const { value, end } = readQuoted(state.text, state.pos, state.line);
    state.pos = end;
    return value;
  }
  const match = /^[^,\]}]*/.exec(state.text.slice(state.pos));
  state.pos += match[0].length;
  return plainScalar(match[0].trim(), state.line);
}

function flowItems(state, close, readItem) {
  state.pos += 1;
  skipSpace(state);
  if (state.text[state.pos] === close) {
    state.pos += 1;
    return;
  }
  for (;;) {
    readItem();
    skipSpace(state);
    const c = state.text[state.pos];
    state.pos += 1;
    if (c === close) return;
    if (c !== ",") throw new YamlError(`expected "," or "${close}"`, state.line);
    skipSpace(state);
    if (state.text[state.pos] === close) {
      state.pos += 1;
      return;
    }
  }
}

function flowSequence(state) {
  const items = [];
  flowItems(state, "]", () => items.push(flowValue(state)));
  return items;
}

function flowMapping(state) {
  const map = {};
  flowItems(state, "}", () => {
    skipSpace(state);
    const keyMatch = /^("(?:[^"\\]|\\.)*"|'[^']*'|[^:,}]+):\s*/.exec(state.text.slice(state.pos));
    if (!keyMatch) throw new YamlError("expected key in flow mapping", state.line);
    state.pos += keyMatch[0].length;
    const key = scalar(keyMatch[1].trim(), state.line);
    setKey(map, String(key), flowValue(state), state.line);
  });
  return map;
}

function setKey(map, key, value, line) {
  if (RESERVED_KEYS.has(key)) throw new YamlError(`key "${key}" is not allowed`, line);
  if (Object.hasOwn(map, key)) throw new YamlError(`duplicate key "${key}"`, line);
  map[key] = value;
}

const KEY = /^("(?:[^"\\]|\\.)*"|'[^']*'|[^\s"'#[{][^:]*?):(?:\s+(.*))?$/;

function splitKey(text) {
  const match = KEY.exec(text);
  if (!match) return null;
  return { key: String(scalar(match[1], 0)), rest: match[2] ?? "" };
}

function parseBlock(lines, index, indent) {
  const first = lines[index];
  if (first.text.startsWith("- ") || first.text === "-") return parseSequence(lines, index, indent);
  return parseMapping(lines, index, indent);
}

function parseNested(lines, index, parentIndent) {
  const next = lines[index];
  if (!next || next.indent <= parentIndent) return { value: null, next: index };
  return parseBlock(lines, index, next.indent);
}

function parseMapping(lines, start, indent) {
  const map = {};
  let index = start;
  while (index < lines.length && lines[index].indent === indent) {
    const { text, line } = lines[index];
    if (text.startsWith("- ")) break;
    const entry = splitKey(text);
    if (!entry) throw new YamlError(`expected "key: value", got "${text}"`, line);
    index += 1;
    if (entry.rest) {
      setKey(map, entry.key, scalar(entry.rest, line), line);
    } else if (lines[index]?.indent > indent && /^[[{]/.test(lines[index].text)) {
      setKey(map, entry.key, scalar(lines[index].text, lines[index].line), line);
      index += 1;
    } else if (lines[index]?.indent === indent && lines[index].text.startsWith("-")) {
      const nested = parseSequence(lines, index, indent);
      setKey(map, entry.key, nested.value, line);
      index = nested.next;
    } else {
      const nested = parseNested(lines, index, indent);
      setKey(map, entry.key, nested.value, line);
      index = nested.next;
    }
  }
  if (index < lines.length && lines[index].indent > indent)
    throw new YamlError("unexpected indentation", lines[index].line);
  return { value: map, next: index };
}

function parseSequence(lines, start, indent) {
  const items = [];
  let index = start;
  while (
    index < lines.length &&
    lines[index].indent === indent &&
    lines[index].text.startsWith("-")
  ) {
    const { text, line } = lines[index];
    const rest = text === "-" ? "" : text.slice(2).trim();
    index += 1;
    if (!rest) {
      const nested = parseNested(lines, index, indent);
      items.push(nested.value);
      index = nested.next;
    } else if (!/^[[{]/.test(rest) && splitKey(rest)) {
      const inner = indent + 2;
      const virtual = [{ indent: inner, text: rest, line }];
      while (index < lines.length && lines[index].indent >= inner)
        virtual.push(lines[(index += 1) - 1]);
      items.push(parseMapping(virtual, 0, inner).value);
    } else {
      items.push(scalar(rest, line));
    }
  }
  return { value: items, next: index };
}

export function parse(source) {
  const lines = tokenize(source);
  if (lines.length === 0) return null;
  if (lines[0].indent !== 0) throw new YamlError("document must start at column 0", lines[0].line);
  const { value, next } = parseBlock(lines, 0, 0);
  if (next < lines.length) throw new YamlError("unexpected content", lines[next].line);
  return value;
}

const PLAIN_SAFE = /^[A-Za-z_./()][A-Za-z0-9_ ./@()*+=:-]*$/;

function needsQuotes(value) {
  if (value === "" || value !== value.trim()) return true;
  if (!PLAIN_SAFE.test(value) || value.includes(": ") || value.endsWith(":")) return true;
  if (/^(?:null|~|true|false|-|---)$/i.test(value)) return true;
  return AMBIGUOUS.some((pattern) => pattern.test(value));
}

function scalarText(value) {
  if (value === null) return "null";
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  return needsQuotes(value) ? JSON.stringify(value) : value;
}

function isScalar(value) {
  return value === null || typeof value !== "object";
}

function flowText(value) {
  if (isScalar(value)) return scalarText(value);
  if (Array.isArray(value)) return `[${value.map(flowText).join(", ")}]`;
  const entries = Object.entries(value).map(([k, v]) => `${scalarText(k)}: ${flowText(v)}`);
  return `{ ${entries.join(", ")} }`;
}

function fitsFlow(value, indent) {
  if (Array.isArray(value)) return value.every(isScalar) && flowText(value).length + indent <= 100;
  return false;
}

function emit(value, indent, out) {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isScalar(item) || fitsFlow(item, indent + 2)) {
        out.push(`${pad}- ${flowText(item)}`);
      } else if (Array.isArray(item)) {
        out.push(`${pad}-`);
        emit(item, indent + 2, out);
      } else {
        const lines = [];
        emit(item, indent + 2, lines);
        if (lines.length === 0) out.push(`${pad}- {}`);
        else out.push(`${pad}- ${lines[0].slice(indent + 2)}`, ...lines.slice(1));
      }
    }
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    const label = `${pad}${scalarText(key)}:`;
    if (isScalar(item) || fitsFlow(item, label.length + 1)) out.push(`${label} ${flowText(item)}`);
    else if (Array.isArray(item) && item.length === 0) out.push(`${label} []`);
    else if (!Array.isArray(item) && Object.keys(item).length === 0) out.push(`${label} {}`);
    else {
      out.push(label);
      emit(item, indent + 2, out);
    }
  }
}

export function stringify(value) {
  if (isScalar(value)) return `${scalarText(value)}\n`;
  const out = [];
  emit(value, 0, out);
  return `${out.join("\n")}\n`;
}

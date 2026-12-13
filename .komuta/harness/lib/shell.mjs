import { posix } from "node:path";

const SPLIT = new Set([
  "&&",
  "||",
  ";",
  ";;",
  "|",
  "|&",
  "&",
  "\n",
  "(",
  ")",
  "$(",
  "<(",
  ">(",
  "`",
]);
const WRITE_REDIRECT = new Set([">", ">>", "&>", "&>>", ">|"]);
const READ_REDIRECT = new Set(["<"]);
const OPERATORS = [
  "<<<",
  "&>>",
  "<<-",
  "&&",
  "||",
  ";;",
  "|&",
  ">>",
  "&>",
  ">|",
  "<<",
  "$(",
  "<(",
  ">(",
  ";",
  "|",
  "&",
  "\n",
  "(",
  ")",
  "`",
  "<",
  ">",
];
const KEYWORDS = new Set(["if", "then", "do", "else", "elif", "while", "until", "!", "{", "}"]);
const SHELLS_LIST = ["sh", "bash", "zsh", "dash", "ksh", "ash", "rbash", "mksh", "yash", "fish"];
const SHELLS = new Set(SHELLS_LIST);
const WRAPPERS = new Set([
  "sudo",
  "env",
  "command",
  "exec",
  "nohup",
  "nice",
  "xargs",
  "stdbuf",
  "setsid",
  "watch",
  "flock",
  "parallel",
  "unbuffer",
  "chronic",
]);
const WRAPPER_VALUE_OPTIONS = new Set([
  "-u",
  "-g",
  "-n",
  "-I",
  "-L",
  "-P",
  "-s",
  "-d",
  "-E",
  "-a",
  "-w",
]);
const MORE_WRAPPERS = new Set([
  "timeout",
  "time",
  "builtin",
  "coproc",
  "caffeinate",
  "function",
  "doas",
  "chroot",
  "ionice",
  "taskset",
  "nsenter",
  "unshare",
  "strace",
  "ltrace",
  "firejail",
  "proot",
  "runuser",
  "su",
]);
const SCRIPT_OPTION_WRAPPERS = new Set(["flock", "su", "runuser"]);
const VARIANT_LIMIT = 16;
const COMMAND_GLOB = /[*?[]/;
const GIT_VALUE_OPTIONS = new Set(["-C", "--git-dir", "--work-tree", "--namespace"]);
const GIT_LONG = {
  commit: ["--no-verify"],
  merge: ["--no-verify"],
  push: ["--no-verify", "--force"],
  reset: ["--hard"],
};
const COMMIT_VALUE_SHORT = new Set(["m", "F", "c", "C", "t", "u", "S"]);
const BRACE_LIMIT = 64;
const ENV_CONFIG = /^(?:GIT_CONFIG(?:_[A-Z0-9_]+)?|XDG_CONFIG_HOME|HOME|GIT_DIR|GIT_EXEC_PATH)$/;
const ENV_COMMAND =
  /^(?:GIT_PAGER|PAGER|GIT_EDITOR|EDITOR|VISUAL|GIT_SEQUENCE_EDITOR|GIT_EXTERNAL_DIFF|GIT_SSH|GIT_SSH_COMMAND|GIT_ASKPASS|SSH_ASKPASS|GIT_PROXY_COMMAND|LESSOPEN|GITHUB_ACTIONS|GITHUB_EVENT_NAME|GITHUB_REF)$/;
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;
const DECLARERS = new Set(["export", "declare", "typeset", "local", "readonly"]);
const READ_VALUE_OPTIONS = new Set(["-p", "-d", "-t", "-n", "-N", "-u"]);
const UNSURE_CLOSE = /\bcase\b|#/;
const STDIN_PATHS = new Set(["/dev/stdin", "/dev/fd/0", "/proc/self/fd/0"]);
const DYNAMIC = /\$\(|`|^\s*\$|^[<>]\(/;
const GIT_EXEC_LONG = {
  fetch: ["--upload-pack"],
  pull: ["--upload-pack"],
  clone: ["--upload-pack"],
  "ls-remote": ["--upload-pack"],
  push: ["--receive-pack", "--exec"],
  archive: ["--exec"],
  grep: ["--open-files-in-pager"],
  rebase: ["--exec"],
  difftool: ["--extcmd"],
};
const GIT_EXEC_SHORT = { clone: "u", "ls-remote": "u", grep: "O", rebase: "x", difftool: "x" };
const CONFIG_WRITE_SUBCOMMANDS = new Set([
  "set",
  "unset",
  "add",
  "edit",
  "rename-section",
  "remove-section",
  "replace-all",
  "unset-all",
]);
const CONFIG_WRITE_FLAGS = new Set([
  "--unset",
  "--unset-all",
  "--add",
  "--replace-all",
  "--edit",
  "-e",
  "--rename-section",
  "--remove-section",
]);
const CONFIG_READS = new Set([
  "--get",
  "--get-all",
  "--get-regexp",
  "--list",
  "-l",
  "--show-origin",
  "--get-urlmatch",
]);

function closing(text, start, open = "(", close = ")") {
  let depth = 1;
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (c === "\\") i += 1;
    else if (c === "'") {
      const end = text.indexOf("'", i + 1);
      i = end === -1 ? text.length : end;
    } else if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      i = j;
    } else if (open === "{" ? text.startsWith("${", i) : c === open) {
      depth += 1;
      if (open === "{") i += 1;
    } else if (c === close && (depth -= 1) === 0) return i;
  }
  return text.length;
}

const STDIN_SCRIPTS = new Set([
  ...SHELLS_LIST,
  "eval",
  "source",
  ".",
  "script",
  "xargs",
  "parallel",
]);

function substitutions(text) {
  const found = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text.startsWith("$(", i)) {
      const end = closing(text, i + 2);
      found.push(text.slice(i + 2, end));
      if (UNSURE_CLOSE.test(text.slice(i + 2, end))) found.push(text.slice(i + 2));
      i = end;
    } else if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      const stop = end === -1 ? text.length : end;
      found.push(text.slice(i + 1, stop));
      i = stop;
    }
  }
  return found;
}

export function readsScript(words) {
  return words.some((w) => STDIN_SCRIPTS.has(String(w).split("/").pop()));
}

function scriptsOf(body, script, quoted) {
  if (script) return [body];
  return quoted ? [] : substitutions(body);
}

function readHeredocs(text, from, heredocs) {
  let i = from;
  const bodies = [];
  for (const { delimiter, tabs, script, quoted } of heredocs) {
    const body = [];
    for (;;) {
      if (i >= text.length) {
        bodies.push(...scriptsOf(body.join("\n"), script, quoted));
        return { next: text.length, bodies };
      }
      const end = text.indexOf("\n", i);
      const stop = end === -1 ? text.length : end;
      const line = text.slice(i, stop);
      i = stop + 1;
      if ((tabs ? line.replace(/^\t+/, "") : line) === delimiter) break;
      body.push(line);
    }
    bodies.push(...scriptsOf(body.join("\n"), script, quoted));
  }
  return { next: i, bodies };
}

export function tokenize(text) {
  const tokens = [];
  const nested = [];
  const heredocs = [];
  let expectDelimiter = null;
  let word = null;
  let quoted = false;
  const isSplit = (token) => token.type === "op" && SPLIT.has(token.value);
  const commandWords = (at) => {
    const out = [];
    for (let k = at - 1; k >= 0 && !isSplit(tokens[k]); k -= 1)
      if (tokens[k].type === "word") out.unshift(tokens[k].value);
    for (let k = at + 1; k < tokens.length && !isSplit(tokens[k]); k += 1)
      if (tokens[k].type === "word") out.push(tokens[k].value);
    return out;
  };
  const bodies = (from) => {
    for (const heredoc of heredocs) heredoc.script = readsScript(commandWords(heredoc.at));
    return readHeredocs(text, from, heredocs);
  };
  const flush = () => {
    if (word === null) return;
    tokens.push({ type: "word", value: word });
    if (expectDelimiter !== null) {
      heredocs.push({ delimiter: word, tabs: expectDelimiter, quoted, at: tokens.length - 1 });
      expectDelimiter = null;
    }
    word = null;
    quoted = false;
  };
  const span = (i, openLength, open, close, closeLength) => {
    const end = closing(text, i + openLength, open, close);
    if (closeLength === 2 && end < text.length && text[end + 1] !== ")") {
      const outer = closing(text, end + 1);
      nested.push(text.slice(i + openLength - 1, outer));
      const stop = Math.min(text.length, outer + 1);
      word = (word ?? "") + text.slice(i, stop);
      return stop;
    }
    nested.push(...substitutions(text.slice(i + openLength, end)));
    const stop = Math.min(text.length, end + closeLength);
    word = (word ?? "") + text.slice(i, stop);
    return stop;
  };
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === "\\" && i + 1 < text.length) {
      word = (word ?? "") + (text[i + 1] === "\n" ? "" : text[i + 1]);
      if (text[i + 1] !== "\n") quoted = true;
      i += 2;
    } else if (c === "'" || (c === "$" && text[i + 1] === "'")) {
      const start = c === "$" ? i + 2 : i + 1;
      const end = text.indexOf("'", start);
      const stop = end === -1 ? text.length : end;
      const raw = text.slice(start, stop);
      word = (word ?? "") + (c === "$" && raw.includes("\\") ? `$'${raw}'` : raw);
      quoted = true;
      i = stop + 1;
    } else if (c === '"' || (c === "$" && text[i + 1] === '"')) {
      quoted = true;
      let value = "";
      let j = c === "$" ? i + 2 : i + 1;
      for (; j < text.length && text[j] !== '"'; j += 1) {
        if (text[j] === "\\" && j + 1 < text.length) value += text[(j += 1)];
        else if (text.startsWith("$(", j)) {
          const end = closing(text, j + 2);
          nested.push(text.slice(j + 2, end));
          if (UNSURE_CLOSE.test(text.slice(j + 2, end))) nested.push(text.slice(j + 2));
          value += text.slice(j, end + 1);
          j = end;
        } else if (text[j] === "`") {
          const end = text.indexOf("`", j + 1);
          const stop = end === -1 ? text.length : end;
          nested.push(text.slice(j + 1, stop));
          j = stop;
        } else value += text[j];
      }
      word = (word ?? "") + value;
      i = j + 1;
    } else if (text.startsWith("$((", i)) {
      i = span(i, 3, "(", ")", 2);
    } else if (word === null && text.startsWith("((", i)) {
      i = span(i, 2, "(", ")", 2);
    } else if (text.startsWith("$[", i)) {
      i = span(i, 2, "[", "]", 1);
    } else if (text.startsWith("${", i)) {
      i = span(i, 2, "{", "}", 1);
    } else if (c === " " || c === "\t") {
      flush();
      i += 1;
    } else if (c === "#" && word === null) {
      while (i < text.length && text[i] !== "\n") i += 1;
    } else {
      const op = OPERATORS.find((o) => text.startsWith(o, i));
      if (op) {
        if ((op === ">" || op === ">>" || op === "<") && word !== null && /^\d+$/.test(word))
          word = null;
        const glued = word !== null;
        flush();
        tokens.push({ type: "op", value: op, glued });
        i += op.length;
        if (op === "<<" || op === "<<-") expectDelimiter = op === "<<-";
        if (op === "\n" && heredocs.length) {
          const read = bodies(i);
          nested.push(...read.bodies);
          i = read.next;
          heredocs.length = 0;
        }
      } else {
        word = (word ?? "") + c;
        i += 1;
      }
    }
  }
  flush();
  if (heredocs.length) nested.push(...bodies(text.length).bodies);
  return { tokens, nested };
}

export function expandBraces(word) {
  const match = /\{([^{}]*,[^{}]*)\}/.exec(word);
  if (!match) return [word];
  const head = word.slice(0, match.index);
  const tail = word.slice(match.index + match[0].length);
  const out = [];
  for (const part of match[1].split(",")) {
    for (const rest of expandBraces(`${head}${part}${tail}`)) {
      out.push(rest);
      if (out.length >= BRACE_LIMIT) return out;
    }
  }
  return out;
}

function stripWrappers(words) {
  const rest = [...words];
  let xargs = false;
  for (;;) {
    const first = rest[0];
    if (first === undefined) return { rest, xargs };
    const name = first.split("/").pop();
    if (ASSIGNMENT.test(first) || KEYWORDS.has(first)) rest.shift();
    else if (WRAPPERS.has(name)) {
      if (name === "xargs" || name === "parallel") xargs = true;
      rest.shift();
      while (rest[0] !== undefined && (rest[0].startsWith("-") || ASSIGNMENT.test(rest[0]))) {
        const option = rest.shift();
        if (WRAPPER_VALUE_OPTIONS.has(option)) rest.shift();
      }
      if (name === "flock") rest.shift();
    } else if (name === "timeout") {
      rest.shift();
      while (rest[0] !== undefined && rest[0].startsWith("-")) rest.shift();
      rest.shift();
    } else return { rest, xargs };
  }
}

function longOption(flag, known) {
  if (!flag.startsWith("--") || flag.length < 4) return null;
  const name = flag.split("=")[0];
  const hits = known.filter((full) => full.startsWith(name));
  return hits.length === 1 ? hits[0] : null;
}

function commitSkipsHooks(flags) {
  for (const flag of flags) {
    if (!/^-[^-]/.test(flag)) continue;
    for (const ch of flag.slice(1)) {
      if (ch === "n") return true;
      if (COMMIT_VALUE_SHORT.has(ch)) break;
    }
  }
  return false;
}

function gitForms(args) {
  const extra = [];
  let configWrite = false;
  const rest = [...args];
  while (rest.length && rest[0].startsWith("-")) {
    const option = rest.shift();
    if (option === "-c") {
      const [key, ...value] = (rest.shift() ?? "").split("=");
      extra.push(`git config ${key} ${value.join("=")}`.trim());
      configWrite = true;
    } else if (option === "--config-env" || option.startsWith("--config-env=")) {
      const spec = option.includes("=") ? option.slice(option.indexOf("=") + 1) : rest.shift();
      const [key] = (spec ?? "").split("=");
      extra.push(`git config ${key} $env`);
    } else if (GIT_VALUE_OPTIONS.has(option)) rest.shift();
  }
  const [sub, ...tail] = rest;
  if (configWrite) extra.push("git config-write");
  if (!sub) return extra;
  const forms = [`git ${[sub, ...tail].join(" ")}`, ...extra];
  if (sub === "send-pack" || sub === "http-push") forms.push(`git push ${tail.join(" ")}`.trim());
  const flags = tail.filter((t) => t.startsWith("-"));
  for (const flag of flags) {
    const full = longOption(flag, GIT_LONG[sub] ?? []);
    if (full) forms.push(`git ${sub} ${full}`);
  }
  if (sub === "config") {
    const plain = [];
    for (let i = 0; i < tail.length; i += 1) {
      if (["--file", "-f", "--blob", "--type", "--default", "--comment"].includes(tail[i])) i += 1;
      else if (!tail[i].startsWith("-")) plain.push(tail[i]);
    }
    const writes =
      CONFIG_WRITE_SUBCOMMANDS.has(plain[0]) || tail.some((t) => CONFIG_WRITE_FLAGS.has(t));
    const read =
      !writes &&
      (plain[0] === "get" ||
        plain[0] === "list" ||
        tail.some((t) => CONFIG_READS.has(t)) ||
        plain.length === 1);
    if (["set", "unset", "get", "add", "replace-all", "unset-all"].includes(plain[0]))
      plain.shift();
    forms.push(`git config ${plain.join(" ")}`);
    if (!read) forms.push("git config-write");
  }
  if (
    (sub === "stash" && ["drop", "clear"].includes(tail[0])) ||
    (sub === "branch" && tail.some((t) => /^-[A-Za-z]*[DfCM]/.test(t) || t === "--force")) ||
    (sub === "checkout" && flags.some((f) => /^-[A-Za-z]*B/.test(f))) ||
    (sub === "switch" && flags.some((f) => /^-[A-Za-z]*C/.test(f) || f === "--force-create")) ||
    (sub === "update-ref" && tail.includes("-d")) ||
    (sub === "reflog" && ["expire", "delete"].includes(tail[0])) ||
    (sub === "gc" && tail.some((t) => t.startsWith("--prune"))) ||
    sub === "prune"
  )
    forms.push("git destroy-history");
  if (sub === "apply" || sub === "am") forms.push("git apply");
  const short = GIT_EXEC_SHORT[sub];
  if (
    flags.some(
      (f) =>
        longOption(f, GIT_EXEC_LONG[sub] ?? []) ||
        (short && new RegExp(`^-[A-Za-z]*${short}`).test(f)),
    ) ||
    (sub === "submodule" && tail.includes("foreach")) ||
    (sub === "bisect" && tail[0] === "run") ||
    ["filter-branch", "filter-repo", "mergetool"].includes(sub)
  )
    forms.push("git exec-command");
  if (sub === "switch" && flags.some((f) => ["-f", "--force", "--discard-changes"].includes(f)))
    forms.push("git discard");
  if (sub === "reset" && flags.some((f) => ["--keep", "--merge"].includes(f)))
    forms.push("git discard");
  if (sub === "commit" && commitSkipsHooks(flags)) forms.push("git commit --no-verify");
  if (sub === "reset" && flags.includes("--hard")) forms.push("git reset --hard");
  const paths = tail.filter((t) => !t.startsWith("-"));
  if (sub === "restore" && !(flags.includes("--staged") || flags.includes("-S")))
    forms.push("git discard");
  if (sub === "restore" && (flags.includes("--worktree") || flags.includes("-W")))
    forms.push("git discard");
  const creates = flags.some((f) => ["-b", "-B", "--orphan"].includes(f));
  if (
    sub === "checkout" &&
    !creates &&
    (tail.includes("--") ||
      flags.some((f) => ["-f", "--force"].includes(f)) ||
      paths.length > 1 ||
      paths.some((p) => [".", ":/", "*"].includes(p)))
  )
    forms.push("git discard");
  return forms;
}

function stdinPath(word) {
  const path = posix.normalize(word);
  return (
    STDIN_PATHS.has(path) || /^\/dev\/fd\/\d+$/.test(path) || /^\/proc\/[^/]+\/fd\/\d+$/.test(path)
  );
}

function shellArgs(args) {
  const found = { command: false, stdin: false, info: false, odd: false, operand: undefined };
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    if (word === "--") {
      found.operand = args[i + 1];
      return found;
    }
    if (word === "-") {
      found.stdin = true;
      return found;
    }
    if (word === "--version" || word === "--help") found.info = true;
    else if (word.startsWith("--")) {
      if (["--rcfile", "--init-file"].includes(word)) i += 1;
    } else if (/^[-+][A-Za-z]+$/.test(word)) {
      const letters = word.slice(1);
      if (letters.includes("c")) found.command = true;
      if (letters.includes("s")) found.stdin = true;
      i += [...letters].filter((l) => l === "o" || l === "O").length;
    } else if (/^[-+]/.test(word)) found.odd = true;
    else {
      found.operand = word;
      return found;
    }
  }
  return found;
}

function replacements(words) {
  const found = ["{}"];
  for (let i = 0; i < words.length; i += 1) {
    if (["-I", "-i", "--replace"].includes(words[i]) && words[i + 1]) found.push(words[i + 1]);
    else if (/^-[Ii]./.test(words[i])) found.push(words[i].slice(2));
    else if (words[i].startsWith("--replace=")) found.push(words[i].slice(10));
  }
  return found;
}

function xargsRunsWrapper(words) {
  const at = words.findIndex((w) => w.split("/").pop() === "xargs");
  if (at === -1) return false;
  return words
    .slice(at + 1)
    .some((w) => !w.startsWith("-") && (WRAPPERS.has(w.split("/").pop()) || MORE_WRAPPERS.has(w)));
}

function forms(words) {
  const { rest, xargs } = stripWrappers(words);
  if (!rest.length)
    return { forms: xargsRunsWrapper(words) ? ["dynamic-script"] : [], scripts: [] };
  const name = rest[0].split("/").pop();
  if (!["[", "[["].includes(rest[0]) && (COMMAND_GLOB.test(rest[0]) || /[$`]/.test(rest[0])))
    return { forms: ["wildcard-command"], scripts: [] };
  if (xargs && replacements(words).some((r) => rest[0].includes(r)))
    return { forms: ["wildcard-command"], scripts: [] };
  if (name === "script") {
    const found = commandOption(rest, 0);
    return { forms: [], scripts: found ? [found] : [] };
  }
  if (SHELLS.has(name)) {
    const shell = shellArgs(rest.slice(1));
    if (shell.command) {
      const script = shell.operand;
      if (
        script === undefined ||
        shell.odd ||
        DYNAMIC.test(script) ||
        (xargs && script.includes("{}"))
      )
        return { forms: ["dynamic-script"], scripts: script === undefined ? [] : [script] };
      return { forms: [], scripts: [script] };
    }
    if (shell.info && shell.operand === undefined) return { forms: [], scripts: [] };
    if (shell.odd || (shell.operand !== undefined && DYNAMIC.test(shell.operand)))
      return { forms: ["dynamic-script"], scripts: [] };
    const stdin = shell.operand === undefined || shell.stdin || stdinPath(shell.operand);
    return { forms: stdin ? ["shell-stdin"] : [], scripts: [] };
  }
  if (name === "eval") {
    const script = rest.slice(1).join(" ");
    return { forms: DYNAMIC.test(script) ? ["dynamic-script"] : [], scripts: [script] };
  }
  if (name === "source" || name === ".") {
    const file = rest[1];
    if (file === undefined || stdinPath(file)) return { forms: ["shell-stdin"], scripts: [] };
    if (DYNAMIC.test(file)) return { forms: ["dynamic-script"], scripts: [] };
  }
  if (name === "git")
    return { forms: [...gitForms(rest.slice(1)), ...(xargs ? ["xargs git"] : [])], scripts: [] };
  const args = rest.slice(1);
  const out = [[name, ...args].join(" ")];
  if (name === "rm" && args.some((a) => /^-[A-Za-z]*[rR]/.test(a) || a === "--recursive"))
    out.push("rm -r");
  if (name === "find" && args.some((a) => ["-delete", "-exec", "-execdir", "-ok"].includes(a)))
    out.push("find -delete");
  if (name === "patch") out.push("git apply");
  return { forms: out, scripts: [] };
}

function commandOption(words, start, letter = "c", long = "--command") {
  const exact = new RegExp(`^-[A-Za-z]*${letter}$`);
  const attached = new RegExp(`^-[A-Za-z]*?${letter}(.+)$`);
  for (let i = start + 1; i < words.length; i += 1) {
    if (exact.test(words[i]) || words[i] === long) return words[i + 1] ?? "";
    if (words[i].startsWith(`${long}=`)) return words[i].slice(long.length + 1);
    const value = attached.exec(words[i]);
    if (value) return value[1];
  }
  return null;
}

function assignedNames(command) {
  const names = [];
  for (const word of command) {
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\+?=/.exec(word);
    if (match) names.push(match[1]);
    for (const set of word.matchAll(/\$\{([A-Za-z_][A-Za-z0-9_]*):?=/g)) names.push(set[1]);
  }
  const { rest } = stripWrappers(command);
  const name = rest[0]?.split("/").pop();
  const args = rest.slice(1);
  const printsOnly = args.some((a) => /^-[A-Za-z]*p/.test(a));
  const nameref = args.some((a) => /^-[A-Za-z]*n/.test(a));
  if (DECLARERS.has(name) && !printsOnly)
    for (const arg of args)
      if (!arg.startsWith("-")) {
        const [left, ...right] = arg.split(/\+?=/);
        names.push(left);
        if (nameref && right.length) names.push(right.join("="));
      }
  if (name === "printf") names.push(...optionValue(args, "-v", null));
  if (name === "read")
    for (let i = 0; i < args.length; i += 1) {
      if (READ_VALUE_OPTIONS.has(args[i])) i += 1;
      else if (args[i] === "-a") names.push(args[(i += 1)]);
      else if (!args[i].startsWith("-")) names.push(args[i]);
    }
  if (["mapfile", "readarray", "getopts"].includes(name)) {
    const plain = args.filter((a) => !a.startsWith("-"));
    if (plain.length) names.push(plain.at(-1));
  }
  return names.filter((n) => typeof n === "string");
}

function wrapperVariants(words) {
  const start = words.findIndex((w) => !ASSIGNMENT.test(w) && !KEYWORDS.has(w));
  if (start === -1) return { variants: [], scripts: [] };
  const name = words[start].split("/").pop();
  if (!WRAPPERS.has(name) && !MORE_WRAPPERS.has(name)) return { variants: [], scripts: [] };
  const variants = [];
  const scripts = [];
  for (let k = start + 1; k < words.length && variants.length < VARIANT_LIMIT; k += 1)
    if (!words[k].startsWith("-")) variants.push(words.slice(k));
  if (SCRIPT_OPTION_WRAPPERS.has(name)) {
    const found = commandOption(words, start);
    if (found !== null) scripts.push(found);
  }
  if (name === "env") {
    const found = commandOption(words, start, "S", "--split-string");
    if (found !== null) scripts.push(found);
  }
  if (name === "parallel" || name === "xargs") {
    const at = words.findIndex((w, i) => i > start && (w === ":::" || w === "::::"));
    if (at !== -1) scripts.push(...words.slice(at + 1));
  }
  return { variants, scripts };
}

function targetDirectory(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-t" || args[i] === "--target-directory") return args[i + 1] ?? null;
    if (args[i].startsWith("--target-directory=")) return args[i].split("=").slice(1).join("=");
  }
  return null;
}

function optionValue(args, short, long) {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === short || args[i] === long) out.push(args[i + 1]);
    else if (long && args[i].startsWith(`${long}=`)) out.push(args[i].slice(long.length + 1));
    else if (
      short &&
      args[i].startsWith(short) &&
      args[i].length > short.length &&
      short.length === 2
    )
      out.push(args[i].slice(2));
  }
  return out.filter((v) => typeof v === "string");
}

function writeTargets(name, args) {
  const plain = args.filter((a) => !a.startsWith("-"));
  if (name === "tee") return plain;
  if (["rm", "unlink", "rmdir", "shred"].includes(name)) return plain;
  if (name === "mv") {
    const dir = targetDirectory(args);
    return dir ? [...plain, dir] : plain;
  }
  if (["cp", "install", "ln", "rsync", "scp"].includes(name)) {
    const dir = targetDirectory(args);
    if (dir) return [dir];
    return plain.length > 1 || name === "ln" ? plain.slice(-1) : [];
  }
  if (name === "curl") return optionValue(args, "-o", "--output");
  if (name === "wget") return optionValue(args, "-O", "--output-document");
  if (name === "tar") return optionValue(args, "-C", "--directory").map((d) => `${d}/_`);
  if (name === "unzip") return optionValue(args, "-d", null).map((d) => `${d}/_`);
  if (name === "sed" && args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith("--in-place")))
    return plain.slice(1);
  if (name === "dd") return args.filter((a) => a.startsWith("of=")).map((a) => a.slice(3));
  if (name === "truncate") {
    const out = [];
    for (let i = 0; i < args.length; i += 1) {
      if (["-s", "--size", "-r", "--reference"].includes(args[i])) i += 1;
      else if (!args[i].startsWith("-")) out.push(args[i]);
    }
    return out;
  }
  if (name === "touch" || name === "chmod") return plain.slice(name === "chmod" ? 1 : 0);
  return [];
}

export function parseShell(text, depth = 0) {
  const { tokens, nested } = tokenize(String(text));
  const result = { commands: [], forms: [], words: [], writes: [], reads: [], dirs: [] };
  let current = [];
  let pending = null;
  const hereStrings = [];
  const end = () => {
    if (current.length) result.commands.push(current);
    current = [];
  };
  const frames = [];
  for (const token of tokens) {
    if (token.type === "op") {
      const top = frames.at(-1);
      const opens =
        ["$(", "<(", ">(", "("].includes(token.value) || (token.value === "`" && top?.op !== "`");
      const closes =
        (token.value === ")" && top && top.op !== "`") || (token.value === "`" && top?.op === "`");
      if (opens) {
        const keep =
          token.value !== "(" && (current.every((w) => ASSIGNMENT.test(w)) || readsScript(current));
        frames.push({ op: token.value, saved: keep ? current : null, glued: token.glued });
        pending = null;
        if (keep) current = [];
        else end();
        continue;
      }
      if (closes) {
        frames.pop();
        pending = null;
        end();
        if (top.saved) {
          const placeholder = top.op === "`" ? "`…`" : `${top.op}…)`;
          current =
            top.glued && top.saved.length
              ? [...top.saved.slice(0, -1), `${top.saved.at(-1)}${placeholder}`]
              : [...top.saved, placeholder];
        }
        continue;
      }
      if (WRITE_REDIRECT.has(token.value)) pending = "writes";
      else if (READ_REDIRECT.has(token.value)) pending = "reads";
      else if (["<<", "<<-"].includes(token.value)) pending = "skip";
      else if (token.value === "<<<") pending = "script";
      else if (SPLIT.has(token.value)) {
        pending = null;
        end();
      }
      continue;
    }
    if (pending) {
      if (pending === "script")
        hereStrings.push(...(readsScript(current) ? [token.value] : substitutions(token.value)));
      else if (pending !== "skip") result[pending].push(...expandBraces(token.value));
      pending = null;
      continue;
    }
    current.push(...expandBraces(token.value));
  }
  end();
  const scripts = [...nested, ...hereStrings];
  for (const command of result.commands) {
    result.words.push(...command);
    const assigned = assignedNames(command);
    if (assigned.some((n) => ENV_CONFIG.test(n))) result.forms.push("git config-env");
    if (assigned.some((n) => ENV_COMMAND.test(n))) result.forms.push("env-command");
    const found = forms(command);
    result.forms.push(...found.forms);
    scripts.push(...found.scripts);
    const wrapped = wrapperVariants(command);
    scripts.push(...wrapped.scripts);
    for (const variant of wrapped.variants) {
      const more = forms(variant);
      result.forms.push(...more.forms);
      scripts.push(...more.scripts);
    }
    const { rest: args } = stripWrappers(command);
    const name = args[0]?.split("/").pop();
    if (name === "cd" || name === "pushd") {
      const dir = args.slice(1).find((a) => !a.startsWith("-") && !DYNAMIC.test(a));
      if (dir) {
        const last = result.dirs.at(-1);
        result.dirs.push(dir);
        if (last && !dir.startsWith("/") && !dir.startsWith("~"))
          result.dirs.push(`${last}/${dir}`);
      }
    }
    result.writes.push(...writeTargets(name, args.slice(1)));
    if (name === "git")
      for (const arg of args.slice(1)) {
        const blob = /^[^:/-][^:]*:(.+)$/.exec(arg);
        if (blob) result.reads.push(blob[1]);
      }
  }
  if (depth < 4)
    for (const script of scripts) {
      const inner = parseShell(script, depth + 1);
      for (const key of ["commands", "forms", "words", "writes", "reads", "dirs"])
        result[key].push(...inner[key]);
    }
  result.forms = result.forms.map((f) => f.toLowerCase());
  return result;
}

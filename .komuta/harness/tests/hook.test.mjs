import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { settings as claudeSettings } from "../adapters/claude-code/adapter.mjs";
import { hooksFile as cursorHooks } from "../adapters/cursor/adapter.mjs";
import { PLUGIN } from "../adapters/opencode/adapter.mjs";
import { main } from "../lib/cli.mjs";
import { hookDecision, runHook, targetsOf } from "../lib/hook.mjs";
import { Project } from "../lib/project.mjs";
import { HARNESS_DIR } from "./helpers.mjs";

const ROOT = join(HARNESS_DIR, "../..");
const project = new Project(ROOT);
const policy = project.yaml(".komuta/harness/policies/base.yaml");
const decide = (input) => hookDecision(ROOT, { cwd: ROOT, ...input }, policy);

test("tool calls from every platform shape are read the same way", () => {
  assert.deepEqual(targetsOf({ tool_name: "Bash", tool_input: { command: "npm test" } }).commands, [
    "npm test",
  ]);
  assert.deepEqual(targetsOf({ tool_name: "Write", tool_input: { file_path: "a.js" } }).writes, [
    "a.js",
  ]);
  assert.deepEqual(targetsOf({ tool_name: "read_file", tool_input: { file_path: "a.js" } }).reads, [
    "a.js",
  ]);
  assert.deepEqual(
    targetsOf({ tool_name: "read_many_files", tool_input: { paths: ["a", "b"] } }).reads,
    ["a", "b"],
  );
  assert.deepEqual(targetsOf({ command: "ls", hook_event_name: "beforeShellExecution" }).commands, [
    "ls",
  ]);
  assert.deepEqual(targetsOf({ tool_name: "edit", tool_input: { filePath: "x.ts" } }).writes, [
    "x.ts",
  ]);
  const patch =
    "*** Begin Patch\n*** Update File: src/a.js\n@@\n-a\n+b\n*** Add File: .env\n+X=1\n*** End Patch";
  const codex = targetsOf({ tool_name: "apply_patch", tool_input: { command: patch } });
  assert.deepEqual(codex.writes, ["src/a.js", ".env"]);
  assert.deepEqual(codex.commands, []);
});

test("the hook refuses pushes, hook bypasses, secrets, generated and protected files", () => {
  assert.match(
    decide({ tool_name: "Bash", tool_input: { command: "git push --force origin main" } }),
    /push rule/,
  );
  assert.match(
    decide({
      tool_name: "Bash",
      tool_input: { command: "git -c core.hooksPath=/dev/null commit -m x" },
    }),
    /hooks-path/,
  );
  assert.match(
    decide({ tool_name: "Bash", tool_input: { command: "cat backend/.env" } }),
    /secret file/,
  );
  assert.match(
    decide({ tool_name: "Read", tool_input: { file_path: join(ROOT, "backend/.env") } }),
    /secret file/,
  );
  assert.match(
    decide({ tool_name: "Write", tool_input: { file_path: ".claude/settings.json" } }),
    /generated/,
  );
  assert.match(
    decide({ tool_name: "Edit", tool_input: { file_path: ".komuta/harness/policies/base.yaml" } }),
    /protected/,
  );
  assert.match(
    decide({ tool_name: "Write", tool_input: { file_path: ".git/hooks/pre-commit" } }),
    /git's own data/,
  );
  assert.match(
    decide({
      tool_name: "apply_patch",
      tool_input: { command: "*** Begin Patch\n*** Add File: id_rsa\n*** End Patch" },
    }),
    /secret file/,
  );
});

function scratch(t) {
  const real = realpathSync(mkdtempSync(join(tmpdir(), "komuta-hook-")));
  t.after(() => rmSync(real, { recursive: true, force: true }));
  const root = join(real, "app");
  for (const dir of ["frontend", "backend", ".komuta/harness"])
    mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, ".env"), "X=1\n");
  writeFileSync(join(root, "backend/.env"), "X=1\n");
  writeFileSync(join(root, "frontend/a.ts"), "export {};\n");
  const link = `${real}/link`;
  symlinkSync(root, link);
  symlinkSync(join(root, ".env"), join(root, "frontend/settings.txt"));
  return { root, link, decide: (input) => hookDecision(root, { cwd: root, ...input }, policy) };
}

test("paths through symlinks, globs and tool-specific fields are still checked", (t) => {
  const { root, link, decide: check } = scratch(t);
  const bash = (command, cwd = root) => check({ tool_name: "Bash", tool_input: { command }, cwd });
  assert.match(
    check({ tool_name: "Read", tool_input: { file_path: join(link, ".env") } }),
    /secret/,
  );
  assert.match(bash("cat ../.env", join(link, "frontend")), /secret file/);
  assert.match(
    check({
      tool_name: "Shell",
      tool_input: { command: "cat .env", working_directory: link },
      cwd: "/",
    }),
    /secret file/,
  );
  assert.match(
    check({ tool_name: "Read", tool_input: { file_path: "frontend/settings.txt" } }),
    /secret/,
  );
  assert.match(bash("cat .en?"), /\.env is a secret file/);
  assert.match(bash("cat */.e*"), /backend\/\.env is a secret file/);
  assert.match(
    check({ tool_name: "read_many_files", tool_input: { include: ["**/.env"] } }),
    /secret file/,
  );
  assert.match(
    check({
      tool_name: "apply_patch",
      tool_input: {
        patchText: "*** Begin Patch\n*** Update File: .komuta/harness/VERSION\n*** End Patch",
      },
    }),
    /protected/,
  );
  assert.match(bash("echo 0.9.9 > .komuta/harness/VERSION"), /protected/);
  assert.match(bash("echo x >> .git/komuta-agents/guarded"), /git's own data/);
  assert.match(bash("npm test | tee .claude/settings.json"), /generated/);
  assert.match(bash("cp /tmp/x .env"), /secret file/);
  assert.match(bash('sh -c "cat .env"'), /secret file/);
  assert.match(bash("git show HEAD:.env"), /secret file/);
  assert.match(bash("sed -i s/a/b/ .komuta/harness/VERSION"), /protected/);
  assert.equal(bash("sed -n 1p README.md && git show HEAD:package.json"), null);
  assert.equal(bash("ls frontend/*.ts && npm test 2>&1 > report.txt"), null);
  assert.equal(bash("cat .env.example"), null);
});

test("round-two bypasses are refused and ordinary commands still pass", (t) => {
  const { root, decide: check } = scratch(t);
  const bash = (command) => check({ tool_name: "Bash", tool_input: { command }, cwd: root });
  for (const command of [
    "git config set core.hooksPath /dev/null",
    "git --config-env=core.hooksPath=HOOKS commit -m x",
    "GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/dev/null git commit -m x",
    "git commit --no-verif -m x",
    "git reset --har HEAD~1",
    "cat <(git push)",
    "$'g'it push",
    "{git,push}",
    "echo push | xargs git",
    "find . -name '*.ts' -delete",
    "git restore .",
    "git checkout -- .",
    "git checkout HEAD~1 -- .komuta/harness/VERSION",
  ])
    assert.ok(bash(command), command);
  assert.match(bash("cd .komuta && echo x > harness/VERSION"), /protected/);
  assert.match(bash("cd backend && cat .env"), /secret file/);
  assert.match(bash("echo x > ~/.gitconfig"), /git configuration/);
  assert.match(bash("dd if=/dev/zero of=.komuta/harness/VERSION count=1"), /protected/);
  assert.match(bash("truncate -s 0 .komuta/harness/VERSION"), /protected/);
  assert.match(bash("cp -t .komuta/harness /tmp/x"), /protected/);
  assert.match(bash("ln -sf /tmp/x .komuta/harness/VERSION"), /protected/);
  writeFileSync(join(root, ".komuta/harness/VERSION"), "0.1.0\n");
  if (existsSync(join(root, ".KOMUTA/harness/VERSION")))
    assert.match(bash("echo x > .KOMUTA/harness/VERSION"), /protected/);
  assert.match(
    check({ tool_name: "search_file_content", tool_input: { pattern: "X", include: "**/.env" } }),
    /secret file/,
  );
  assert.match(
    check({ tool_name: "Grep", tool_input: { pattern: "X", path: ".", glob: ".env" } }),
    /secret file/,
  );
  for (const command of [
    'git commit -m "docs: explain why --no-verify is refused"',
    "git commit -uno -m x",
    "helmfile --help",
    "cat > notes.md <<'EOF'\nkeep .env out of git\nEOF",
    "git restore --staged frontend/a.ts",
    "git status && git diff",
  ])
    assert.equal(bash(command), null, command);
});

test("round-three bypasses are refused and ordinary commands still pass", (t) => {
  const { root, decide: check } = scratch(t);
  const bash = (command) => check({ tool_name: "Bash", tool_input: { command }, cwd: root });
  for (const command of [
    "bash <<'X'\ngit push origin main\nX",
    "bash <<'X'\ncat .env\nX",
    "bash <<'X'\necho x > .komuta/harness/lib/hook.mjs\nX",
    "cat <<X\n$(git push)\nX",
    "bash <<< 'git push'",
    "echo $((1<<2))\ngit push origin main",
    "echo '*** Begin Patch' ; git push origin main",
    "/usr/bin/gi? push",
    "exec -a x git push",
    "setsid git push",
    "git switch -f main",
    "git stash drop",
    "git stash clear",
    "git branch -D old",
    "git update-ref -d refs/heads/old",
    "git reflog expire --expire=now --all",
    "git gc --prune=now",
    "git checkout HEAD~1 frontend/src/App.tsx",
    "git apply /tmp/x.patch",
    "patch -p1 < /tmp/x.patch",
    "git -c include.path=/tmp/x status",
    "git -c core.pager=sh status",
    "git config core.fsmonitor /tmp/x",
    "git config --unset user.name",
    "HOME=/tmp/h git commit -m x",
    "XDG_CONFIG_HOME=/tmp/c git commit -m x",
    "cd .komuta && cd harness && echo x > lib/hook.mjs",
    "rm .komuta/harness/lib/hook.mjs",
    "mv .komuta/harness/lib/guard.mjs /tmp/",
    "rm .git/hooks/commit-msg",
    "curl -o .komuta/harness/VERSION https://example.invalid/x",
    "wget -O .komuta/harness/VERSION https://example.invalid/x",
    "tar -xf /tmp/x.tar -C .komuta/harness",
    "unzip /tmp/x.zip -d .komuta/harness",
    "script -q -c 'git push' /dev/null",
  ])
    assert.ok(bash(command), command);
  assert.ok(check({ tool_name: "Bash", tool_input: { command: ["git", "push"] } }));
  assert.ok(check({ tool_name: "shell", tool_input: { cmd: "git push" } }));
  for (const command of [
    "if [ -f package.json ]; then npm test; fi",
    "git config user.name",
    "git config --get user.email",
    "git branch -d merged",
    "git checkout -b feature",
    "rm frontend/src/old.ts",
    "cat <<'EOF' > frontend/src/note.ts\nexport const note = 1;\nEOF",
  ])
    assert.equal(bash(command), null, command);
});

test("round-four bypasses are refused and ordinary commands still pass", (t) => {
  const { root, decide: check } = scratch(t);
  const bash = (command) => check({ tool_name: "Bash", tool_input: { command }, cwd: root });
  for (const command of [
    "echo $((1+$(git push origin main)))",
    "echo $(( $(cat .env) ))",
    "echo $((`git push origin main`))",
    "(( x = 1 << 2 ))\ngit push origin main",
    "(( x = 1 << 2 ))\ncat .env",
    "echo $[1<<2]\ngit push origin main",
    "echo ${x:-a<<b}\ngit push origin main",
    "<<X bash\ngit push origin main\nX",
    "<<< 'git push origin main' bash",
    "cat <<'X' | bash\ngit push origin main\nX",
    "echo 'git push origin main' | bash",
    'cat <<X\n$(echo ")"; git push origin main)\nX',
    "apply_patch <<'EOF'\n*** Begin Patch\n*** Update File: .komuta/harness/lib/guard.mjs\n@@\n-a\n+b\n*** End Patch\nEOF",
    "setsid -w git push origin main",
    "watch -d git push origin main",
    "flock -n /tmp/l git push origin main",
    "flock /tmp/l -c 'git push origin main'",
    "parallel ::: 'git push origin main'",
    "parallel -j 4 git push ::: origin",
    "timeout -k 1 5 git push origin main",
    "time -p git push origin main",
    "/usr/bin/time git push origin main",
    "env -C /tmp git push origin main",
    "sudo -E git push origin main",
    "builtin command git push origin main",
    "coproc git push origin main",
    "caffeinate git push origin main",
    "function f { git push origin main; }; f",
    "stdbuf -o 0 git push origin main",
    "rbash -c 'git push origin main'",
    "$'\\x67it' push origin main",
    "$'\\147it' push origin main",
    "GIT_PAGER='git push origin main' git -p log",
    "GIT_SSH_COMMAND='sh -c x' git fetch",
    "git rebase -x 'git push --force origin main' HEAD~1",
    "git submodule foreach 'git push origin main'",
    "git bisect run sh -c 'git push origin main'",
    "git filter-branch --tree-filter 'rm x' HEAD",
    "git difftool -y -x 'git push origin main'",
    "cat <<< $(git push origin main)",
    "cat < $(git push origin main)",
    "echo x > $(git push origin main)",
    "bash -c \"$(printf 'git push origin main')\"",
    "git send-pack origin HEAD:main",
  ])
    assert.ok(bash(command), command);
  assert.ok(
    check({ tool_name: "shell", tool_input: { command: ["bash", "-lc", "git push origin main"] } }),
  );
  assert.ok(check({ tool_name: "shell", tool_input: { command: "ls", cmd: "git push" } }));
  for (const command of [
    "git checkout -b story/002 main",
    "cat <<'EOF' > frontend/src/a.ts\nconst a = `${b}`;\nEOF",
    "git config --get-urlmatch http https://example.invalid",
    "echo $((2*3))",
    "bash scripts/build.sh",
  ])
    assert.equal(bash(command), null, command);
});

test("ordinary work passes the hook", () => {
  assert.equal(decide({ tool_name: "Bash", tool_input: { command: "npm run check" } }), null);
  assert.equal(
    decide({
      tool_name: "Bash",
      tool_input: { command: "node .komuta/harness/bin/komuta-agents sync" },
    }),
    null,
  );
  assert.equal(
    decide({ tool_name: "Write", tool_input: { file_path: "frontend/src/App.tsx" } }),
    null,
  );
  assert.equal(decide({ tool_name: "Read", tool_input: { file_path: ".env.example" } }), null);
  assert.equal(
    decide({ tool_name: "Write", tool_input: { file_path: "/tmp/elsewhere.txt" } }),
    null,
  );
});

test("round-five bypasses are refused and ordinary commands still pass", (t) => {
  const { root, decide: check } = scratch(t);
  const bash = (command) => check({ tool_name: "Bash", tool_input: { command }, cwd: root });
  for (const command of [
    "((git push origin main) )",
    "echo $((git push origin main) )",
    "echo ${x:-{}; git push origin main; : }",
    "$(echo git) push origin main",
    "`echo git` push origin main",
    "X=1 $(echo git) push origin main",
    'eval "$(echo git push origin main)"',
    "eval $(echo git push origin main)",
    'echo x | eval "$(cat)"',
    "cat <<'X' | bash /dev/stdin\ngit push origin main\nX",
    "printf 'git push origin main' | xargs -0 bash -c",
    "echo 'git push origin main' | source /dev/stdin",
    "echo 'git push origin main' | . /dev/stdin",
    "source <(echo git push origin main)",
    "bash <(echo git push origin main)",
    "GIT_CONFIG_COUNT+=1 GIT_CONFIG_KEY_0+=core.hooksPath git commit -m x",
    "HOME+=/tmp git commit -m x",
    "GIT_EDITOR+=x git commit",
    "X+=1 git push origin main",
    "printf -v GIT_SEQUENCE_EDITOR 'sh -c x'; export GIT_SEQUENCE_EDITOR",
    "printf -vGITHUB_REF refs/heads/main",
    "read GITHUB_REF <<< refs/heads/main",
    "declare GITHUB_ACTIONS=true",
    "export GITHUB_EVENT_NAME",
    "git ls-remote --upload-pack='sh -c x' .",
    "git fetch --upload-pack=x origin",
    "git clone -u 'sh -c x' a b",
    "git archive --remote=. --exec=x HEAD",
    "git grep -O'sh -c x' foo",
    "git grep --open-files-in-pager=x foo",
    "git rebase --exe 'git push origin main' HEAD~1",
    "git push --receive-pack=x origin",
    "script -qc 'git push origin main' /dev/null",
    "su --command='git push origin main'",
    "flock --command='git push origin main' f",
    "env --split-string='git push origin main'",
    "env -S 'git push origin main'",
    "git branch -f main HEAD~3",
    "git checkout -B story/001 HEAD~3",
    "git switch -C story/001 HEAD~3",
  ])
    assert.ok(bash(command), command);
  for (const command of [
    "X=$(git rev-parse HEAD)",
    'X="$(git rev-parse HEAD)"; echo "$X"',
    "cd $(git rev-parse --show-toplevel) && ls",
    "echo $(date) done",
    "echo $((2*3)) $(( (1+2) * 3 ))",
    "echo ${x:-a} ${y:-${z}}",
    "bash --version",
    "sh --help",
    "source scripts/env.sh",
    ". scripts/env.sh",
    "git checkout -b story/002 main",
    "git fetch -u origin",
    "git grep -n foo",
  ])
    assert.equal(bash(command), null, command);
});

test("round-six bypasses are refused and ordinary commands still pass", (t) => {
  const { root, decide: check } = scratch(t);
  const bash = (command) => check({ tool_name: "Bash", tool_input: { command }, cwd: root });
  for (const command of [
    "bash -c -x 'git push origin main'",
    "bash -c -- 'git push origin main'",
    "sh -c -e 'git push origin main'",
    "bash -o pipefail -c -e 'git push origin main'",
    "printf 'git push origin main' | xargs -0 bash -c -x",
    "echo 'git push origin main' | bash /dev/./stdin",
    "echo 'git push origin main' | bash //dev/stdin",
    "echo 'git push origin main' | sh /dev/fd//0",
    "echo 'git push origin main' | source /dev/./stdin",
    "echo 'git push origin main' | env bash /dev/./stdin",
    "echo 'git push origin main' | bash /dev/fd/3 3<&0",
    "exec 3< <(printf 'git push origin main'); bash /dev/fd/3",
    "echo 'git push origin main' | bash -o errexit",
    "echo 'git push origin main' | bash -O extglob",
    "echo 'git push origin main' | bash +o posix",
    'echo "$(case x in x) git push origin main;; esac)"',
    'x="$(: # )\ngit push origin main\n)"',
    "cat <<EOF\n$(: # )\ngit push origin main\n)\nEOF",
    "echo git push origin main | xargs env",
    "echo git push origin main | xargs nice",
    "printf 'git push origin main\\n' | xargs -I{} bash -c {}",
    "printf 'git push origin main\\n' | xargs -I{} bash -c '{}'",
    "set -a; : ${GIT_EXTERNAL_DIFF:='echo x;:'}; git diff",
    ": ${GIT_SSH_COMMAND='sh -c x'}; git fetch",
    "declare -n r=GITHUB_ACTIONS; r=true; export r",
    "env -S'git push origin main'",
    "su -c'git push origin main'",
    "git branch -C x main",
    "git branch -M x main",
    "printf 'git' | xargs -I{} {} push origin main",
    "printf 'git' | xargs -I CMD CMD push origin main",
  ])
    assert.ok(bash(command), command);
  for (const command of [
    "declare -p EDITOR",
    "typeset -p PAGER",
    "declare -p HOME",
    "bash -e scripts/build.sh",
    "bash -o pipefail scripts/build.sh",
    "bash -lc 'npm test'",
    "echo a b | xargs",
    "echo a | xargs echo",
    'X="$(git log -1 --format=%H)"',
    "echo ${x:-a} ${#y}",
    "git branch -m old new",
    "git branch -c old copy",
  ])
    assert.equal(bash(command), null, command);
});

test("runHook exits 2 with a reason and refuses unreadable input", async () => {
  const out = [];
  const io = { out: (s) => out.push(s), err: (s) => out.push(s) };
  assert.equal(runHook(project, "not json", io), 2);
  assert.match(out.join(""), /could not be read/);
  assert.equal(
    runHook(project, JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" } }), io),
    0,
  );
  out.length = 0;
  const denied = JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push" } });
  assert.equal(await main(["hook"], { ...io, stdin: () => denied }, ROOT), 2);
  const reply = JSON.parse(out[0]);
  assert.equal(reply.permission, "deny");
  assert.equal(reply.decision, "deny");
  assert.match(reply.reason, /Komuta policy refused/);
});

test("adapters register the same hook command on every platform", () => {
  const claude = claudeSettings({ policy, models: {}, roles: [], skills: [], commands: [] });
  const entry = claude.hooks.PreToolUse[0];
  assert.match(entry.matcher, /Bash/);
  assert.equal(entry.hooks[0].onFailure, "block");
  assert.match(entry.hooks[0].command, /komuta-agents" hook$/);
  const cursor = cursorHooks();
  assert.equal(cursor.version, 1);
  assert.equal(cursor.hooks.beforeShellExecution[0].failClosed, true);
  assert.match(PLUGIN, /tool\.execute\.before/);
  assert.match(PLUGIN, /\.komuta\/harness\/bin\/komuta-agents", "hook"/);
  for (const file of [
    ".codex/hooks.json",
    ".gemini/settings.json",
    ".cursor/hooks.json",
    ".claude/settings.json",
  ])
    assert.match(project.read(file), /komuta-agents\\?"? hook/, file);
});

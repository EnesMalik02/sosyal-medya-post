# claude-code

Doğrulama: 2026-11-25. Kaynaklar: https://code.claude.com/docs/en/sub-agents ·
/skills · /slash-commands · /permissions · /memory

- `CLAUDE.md` yalnız `@AGENTS.md` içerir. Claude Code `AGENTS.md`'yi ancak hiç `CLAUDE.md`
  yokken yerel okur; import her durumda çalışır.
- `.claude/agents/<örnek>.md`: `name`, `description`, `tools`, `model` (alias), `skills`.
  `tools`: her zaman `Read, Glob, Grep`; yazma alanı varsa `Edit, Write`; `exec` varsa
  `Bash`; `network: true` ise `WebFetch, WebSearch`.
- `.claude/settings.json` `permissions.deny`: secret dosyaları için `Read`/`Edit`, korunan
  yollar ve `.git/` için `Edit`, politika komutları için `Bash(...)`. Yollar gitignore
  sözdizimindedir ve `/` ile proje köküne bağlanır.
- Sınır: `!` istisnası yalnız çapasız kurallardan pay ayırır; Komuta kuralları `/` ile
  çapalar. Bu yüzden `secret-allow` (`**/.env.example`) burada uygulanmaz; `.env.example`
  araçla okunamaz. Çapasız kural + `!` istisnası Faz 3'te denenip seçilebilir.
- Üretilen dosyalar `Edit` reddiyle korunur (`/.claude/**`, `/CLAUDE.md` ...).
- Sınır: rolün `read` glob'ları çevrilmez; `Bash` olan rolde `network: false` kabuğu
  kapatmaz.
- Sınır: yol kısıtı oturum düzeyindedir, subagent başına değildir. Rol bazlı yol denetimi
  guard'dadır. `settings.json` ayrıca `PreToolUse` hook'unu (`Bash|Read|Edit|Write|MultiEdit|NotebookEdit`,
  `onFailure: block`) `komuta-agents hook`'a bağlar (ADR-0021). Hook rolden bağımsızdır;
  subagent frontmatter hook'u kullanılmaz.

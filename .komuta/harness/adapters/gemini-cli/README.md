# gemini-cli

Doğrulama: 2026-11-25. Kaynaklar: https://geminicli.com/docs/reference/configuration/ ·
/docs/core/subagents/ · /docs/cli/custom-commands/ · /docs/cli/skills/

- `GEMINI.md` kısa bir yönlendirmedir; `.gemini/settings.json`
  `context.fileName: ["AGENTS.md", "GEMINI.md"]` ile `AGENTS.md`'yi yükler.
- `tools.exclude`: politika komutlarından önek kuralları `run_shell_command(<önek>)` olarak
  yazılır. `contains` kuralları (`--no-verify`) önek değildir; `BeforeTool` hook'u
  (`komuta-agents hook`) uygular.
- `.gemini/agents/<örnek>.md`: `name`, `description`, `tools` listesi (`read_file`,
  `read_many_files`, `list_directory`, `glob`, `grep_search`; yazma: `write_file`,
  `replace`; exec: `run_shell_command`; ağ: `web_fetch`, `google_web_search`).
- `.gemini/commands/<ad>.toml`: `description`, `prompt`; argüman `{{args}}`.
- Varsayım: Gemini CLI, Google'ın 2026-06-18 duyurusuyla ücretsiz kullanıcılarda Antigravity
  CLI ile değişti. Antigravity yolları doğrulanmadı; ayrı adapter adayıdır (issue).
- Sınır: okuma reddi, yol kısıtı ve üretilen dosya koruması yoktur; rolün `read` glob'ları
  çevrilmez, `run_shell_command` olan rolde `network: false` kabuğu kapatmaz. `BeforeTool`
  hook'u (`run_shell_command|write_file|replace|read_file|read_many_files`, 30 sn) ve guard'a
  kalır; hook düşerse açık geçer.

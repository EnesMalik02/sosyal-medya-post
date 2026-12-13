# agents-md

`AGENTS.md`'yi yerel okuyan platformlar (Codex CLI, Cursor, OpenCode, `context.fileName`
ile Gemini CLI) ve MCP sohbet ajanı için tek giriş: `AGENTS.md` sonundaki
`<!-- komuta-agents:begin agent-team -->` bloğu. Kaynak `workflows/agents-section.md`;
blok 2 KiB'ı aşamaz (validate), çünkü Codex proje ve global `AGENTS.md`'leri 32 KiB'ta keser.
Dosyanın geri kalanı elle yazılır ve sync tarafından değiştirilmez.

`.agents/skills/<ad>/` Agent Skills standardının ortak proje dizinidir: Codex, Gemini CLI,
Cursor ve OpenCode okur.

Kaynaklar (2026-11-25): https://agents.md · https://agentskills.io/specification

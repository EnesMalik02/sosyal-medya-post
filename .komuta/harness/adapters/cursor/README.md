# cursor

Doğrulama: 2026-11-25. Kaynaklar: https://cursor.com/docs/context/subagents ·
/docs/context/skills · /docs/cli/reference/permissions · /docs/agent/hooks

- `AGENTS.md` yerel okunur; ayrıca `.cursor/rules/` üretilmez.
- `.cursor/agents/<örnek>.md`: `name`, `description`, `model` (`inherit`), `readonly`
  (yazma alanı boşsa `true`). Cursor'da araç listesi yoktur.
- `.cursor/commands/<ad>.md`: düz markdown. `{{args}}` gövdeden çıkarılır ve sona "komuttan
  sonra yazılan metin argümandır" satırı eklenir; komut harfiyen çalıştırılabilir kalır.
- `.cursor/cli.json` `permissions.deny`: secret dosyaları için `Read`/`Write`, korunan yollar
  ve `.git/` ve üretilen dosyalar için `Write`, politika komutları için `Shell(...)`. Önek
  kuralı `Shell(<ilk-token>:<kalan>*)` (ör. `Shell(git:push*)`), `contains` kuralı
  `Shell(*:*--no-verify*)` olur. Dokümanda yalnız `Shell(curl:*)` örneği var; argüman
  globunun boşluk ve iki nokta davranışı doğrulanmadı, Faz 3'te denetlenir. Geçersiz bir kural
  bütün `cli.json`'ı geçersiz kılıyorsa secret reddi de düşer; Faz 3 bunu ayrıca dener. Yalnız Cursor CLI uygular; editör ajanı için
  `.cursor/hooks.json` `beforeShellExecution` ve `preToolUse` hook'ları (`failClosed: true`)
  `komuta-agents hook`'u çağırır. Deny her zaman kazandığı için `secret-allow` uygulanmaz.
- Varsayım: Cursor `.claude/agents/` ve `.claude/skills/`'i de okur; aynı adlı kopyalar
  özdeştir. Tekilleştirme davranışı Faz 3'te denetlenir.
- Sınır: rolün `read` glob'ları çevrilmez; okuma kısıtı yalnız secret'lar içindir.

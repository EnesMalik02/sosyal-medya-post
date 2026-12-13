# opencode

Doğrulama: 2026-11-25. Kaynaklar: https://opencode.ai/docs/config/ · /docs/agents/ ·
/docs/commands/ · /docs/permissions/ · /docs/migrate-v1/

- V2 biçimi: `opencode.json` `$schema` ve sıralı `permissions` dizisi; son eşleşen kural
  kazanır.
- `.opencode/agents/<örnek>.md`: `description`, `mode: subagent`, `permissions`. Sıra:
  `edit *` deny → rolün yazma glob'ları allow → `exec` yoksa `shell *` deny → ağ kapalıysa
  `webfetch`/`websearch` deny → temel politika (secret, korunan yol, `.git/`, komutlar).
  Politika en sonda olduğu için rol izni bir secret'ı açamaz.
- OpenCode globlarında `*` `/`'yi de geçer. Deny çevirisi geniştir (`**/.env` → `*.env`);
  allow çevirisi dardır (`backend/**` → `backend/*`, `**/x` → `x` ve `*/x`), tek segmentli
  `*` içeren izin yazılmaz.
- `secret-allow` yalnız `read` izni olarak yazılır; `.env.example` düzenlemesi kapalıdır.
  Rolün okuması `**` değilse `read *` deny ardından dar `read` allow'ları yazılır ve
  `secret-allow` o role eklenmez.
- Üretilen dosyalar ve korunan yollar `edit` deny alır.
  Böyle bir role brief'inin okumasını istediği yollar (kendi örnek dosyası, `AGENTS.md`,
  `CONTEXT.md`, politika, `team.yaml`, story'ler, skill'leri) eklenir ve `grep` kapatılır.
- Sınır: `exec` olan rolde `network: false` yalnız `webfetch`/`websearch`'ü kapatır.
- Sınır: OpenCode `grep` izni dosya yoluna değil desene uygulanır; `**` okuyan rollerde
  `grep` secret dosyalarının içeriğini görebilir. Faz 2e plugin'i ve guard'a kalır.
- `model` varsayılanı `inherit`: OpenCode sağlayıcıyı kullanıcı seçer.
- Hook yalnız JS plugin'idir: `.opencode/plugins/komuta-guard.js`, V1 `tool.execute.before`
  biçiminde, bağımlılıksız; tool çağrısını `komuta-agents hook`'a verir ve ret durumunda hata
  fırlatır. V2 plugin API'sinde engelleme belgelenmediği için V2'de doğrulanmadı (ADR-0021).

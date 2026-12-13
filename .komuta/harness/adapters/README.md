# Platform adapter'ları

Her dizin bir `adapter.mjs` modülüdür: `{ id, outputs(ctx) }`. `komuta-agents sync` hepsini
yükler, çıktılarını tek planda birleştirir ve `.komuta/team/generated.json`'a yazar.
`shared.mjs` ortak çeviri yardımcılarıdır; adapter değildir.

| Adapter       | Ürettiği                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------- |
| `agents-md`   | `AGENTS.md` içindeki `agent-team` bloğu, `.agents/skills/` (Agent Skills standardının ortak dizini) |
| `claude-code` | `CLAUDE.md`, `.claude/settings.json`, `.claude/skills/`, `.claude/agents/`, `.claude/commands/`     |
| `codex`       | `.codex/agents/*.toml`                                                                              |
| `gemini-cli`  | `GEMINI.md`, `.gemini/settings.json`, `.gemini/agents/`, `.gemini/commands/*.toml`                  |
| `cursor`      | `.cursor/cli.json`, `.cursor/agents/`, `.cursor/commands/`                                          |
| `opencode`    | `opencode.json`, `.opencode/agents/`, `.opencode/commands/`                                         |

Ortak kurallar:

- Subagent'lar `team/agents/` örneklerinden üretilir; orkestratör ana oturumdur, subagent
  olmaz. Gövde rol metnidir; sonuna `Komuta çalışma sözleşmesi` bölümü eklenir.
- Model seviyesi `models.yaml` ve varsa `team/models.override.yaml`'dan gelir. `inherit`
  model anahtarı yazılmaz; platform oturumunun modeli kullanılır.
- Komut metinlerindeki `{{args}}` platformun argüman sözdizimine çevrilir.
- İzin dosyaları `policies/base.yaml`'dan üretilir. Yasak (deny) desenleri nötr globdan
  **geniş ya da eşit**, izin (allow) desenleri **dar ya da eşit** çevrilir; dar çevrilemeyen
  izin (ör. tek segmentli `*`) hiç yazılmaz. Testler: `tests/adapters.test.mjs`.
- Üretilen dosyalar (`shared.mjs` `GENERATED`: `.agents/`, `.claude/`, `.codex/`,
  `.cursor/`, `.gemini/`, `.opencode/`, `CLAUDE.md`, `GEMINI.md`, `opencode.json`) yol reddi
  destekleyen platformlarda düzenlemeye kapalıdır (Claude Code, Cursor CLI, OpenCode).
  Generator bunları node ile yazdığı için `sync` etkilenmez.
- Skill dosyaları bayt bayt kopyalanır. Başlık yalnız yorum sözdizimi bilinen türlere eklenir
  (`md` için HTML yorumu, `toml`/`yaml`/`sh`/`py` için `#`, `js`/`ts` için `//`, `html` için
  `<!-- -->`, `css` için `/* */`). JSON, düz metin ve binary dosyalar başlıksızdır; kaynakları
  `generated.json`'da kayıtlıdır, binary'ler orada `encoding: "base64"` taşır. Manifestte `encoding` yalnız skill kopyasında
  (kaynak `skills/<ad>/<yol>`, hedef `…/<ad>/<yol>`) kabul edilir. Başlıksız bir dosya yalnız
  skill kopyasıysa ve kökü hâlâ üretiliyorsa silinir; diğerleri "kept" kalır. Manifest
  (`.komuta/team/generated.json`) de düzenlemeye kapalıdır. Manifest elle değiştirilirse skill kökleri içindeki (ör.
  `.claude/skills/`) bir dosya silinebilir; bu dizinler generator'ındır, oraya elle dosya
  koyulmaz.
- Ortak sınırlar: rolün `read` glob'ları yalnız OpenCode'da uygulanır; diğer platformlarda her
  rol secret dışındaki her şeyi okur. `exec` olan bir rolde `network: false` yalnız ağ
  araçlarını kapatır; kabuk komutu (`curl`) ağa çıkabilir.
- Komut kuralları kabuk ayrıştırmasıyla uygulanır: tırnak, kaçış, `$()`, alt kabuk
  (`sh -c`, `eval`), sarmalayıcılar (`sudo`, `env`, `xargs`, `timeout`) ve git'in genel
  seçenekleri (`-c`, `-C`, `--git-dir`) ayıklanır. Değişken açılımı (`$CMD push`),
  başka yorumlayıcılar (`node -e`, `python -c`) ve dosyaya yazılıp çalıştırılan script'ler
  görülmez. Asıl denetim guard, `max-deletions` ve çalışma alanında push kimlik bilgisi
  olmamasıdır.
- Hook okuma reddini yol alanları, kabuk kelimeleri, yönlendirmeler ve glob açılımıyla
  uygular. Özyinelemeli arama (`grep -r .`, kök dizinde ripgrep) tek tek dosyaları
  hook'a göstermez; ripgrep'in `.gitignore` ve gizli dosya varsayılanları `.env`'i
  çoğunlukla dışarıda bırakır ama bu bir garanti değildir.

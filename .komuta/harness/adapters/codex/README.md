# codex

Doğrulama: 2026-11-25. Kaynaklar: Codex dokümanları (config reference, subagents,
build-skills, agents-md, hooks).

- `.codex/agents/<örnek>.toml`: `name`, `description`, `developer_instructions`,
  `model_reasoning_effort`. `model` yalnız `models.yaml` bir model adı verirse yazılır;
  varsayılan `inherit`, çünkü hesapta olmayan bir model alt ajanı başlatmaz.
- Skill'ler `agents-md` adapter'ının `.agents/skills/` dizininden okunur.
- Proje düzeyi özel komut yoktur (`~/.codex/prompts` kullanıcıya özeldir ve kullanımdan
  kalkıyor). Fallback: `AGENTS.md` bloğu `npm run team -- <alt-komut>`'u söyler.
- Sınır: alt ajan başına araç veya yol kısıtı yoktur; `sandbox_mode` üst oturumdan gelir.
  `.codex/config.toml` yalnız güvenilen projede yüklendiği için üretilmez.
- Sınır: secret okuma reddi, üretilen dosya koruması ve komut kuralları Codex'te
  izin dosyasıyla yazılamaz; `.codex/hooks.json` `PreToolUse` hook'u (`^(Bash|apply_patch)$`)
  `komuta-agents hook`'u çağırır ve yolu `apply_patch` metninden okur. Hook yalnız güvenilen
  projede çalışır ve düşerse açık geçer; son savunma guard'dır (ADR-0021).

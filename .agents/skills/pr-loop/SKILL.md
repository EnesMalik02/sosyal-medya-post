---
name: pr-loop
description: Use when starting a story branch, merging finished stories or preparing to save the workspace to GitHub. Covers the local branch, review and merge loop, parking unfinished stories and the checks before a save.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/pr-loop/SKILL.md; elle düzenlemeyin -->

# PR döngüsü

Sandbox'ta mod `local`'dir: ajanın GitHub erişimi yoktur, uzak repoya tek yol Komuta
kaydıdır. `gh` erişimi olan yerel klonda mod `remote`'tur ve aynı adımlar gerçek PR'la
yürür.

## Dal ve commit

1. Spec sahibi (quick'te orkestratör, standard'da product-analyst, full'de planner) story'yi `main`'de `ready` yapıp commit'ledikten sonra orkestratör dalı açar:
   `node .komuta/harness/bin/komuta-agents branch STORY-NNN` (`story/<NNN>`; birden çok id
   verilirse `story/batch-<n>`). Aynı anda tek story dalı açıktır.
2. Roller commit'i yalnız `node .komuta/harness/bin/komuta-agents commit` ile atar.
   Araç `Komuta-Role`, `Komuta-Instance`, `Komuta-Story` trailer'larını ekler, yalnız
   `story.files ∩ rol yazma alanı`nı sahneler ve guard'ı koşar.
3. Review bulguları story'nin `## Review` bölümüne yazılır; düzeltme aynı dalda.

## Merge

Gruptaki her story `done` olunca orkestratör `node .komuta/harness/bin/komuta-agents merge` koşar: `--no-ff`,
`Komuta-Merge` trailer'ı, dal silinir. Guard başka durumda merge'ü reddeder.

## Kayıttan önce

- `HEAD` `main`'de ve story dalı kalmadı. Yarım story varsa `node .komuta/harness/bin/komuta-agents park
STORY-NNN` yama dosyasına alır; sonra `unpark` geri getirir.
- Çalışma ağacı temiz (`node .komuta/harness/bin/komuta-agents status`).
- `npm run check` temiz ve `node .komuta/harness/bin/komuta-agents guard --record` "no
  problems" der. `--record` temiz ucu `.git/komuta-agents/guarded`'a yazar; bir sonraki
  guard oradan başlar. Guard kırmızıysa kayıt önerilmez.
- Kaydedilmemiş commit sayısı 200'ün altında; 150'de kayıt öner.
- Kayıt kullanıcıya önerilir; ajan kendisi push etmez.

## Harness upgrade

`node .komuta/harness/bin/komuta-agents upgrade` sonrası iki commit:

1. `node .komuta/harness/bin/komuta-agents commit --role orchestrator --story none --change harness-upgrade -m "chore(harness): upgrade"`;
2. `npm run team -- rescale`, ardından `node .komuta/harness/bin/komuta-agents commit --role orchestrator --story none -m "chore(team): rescale after the harness upgrade"`.

Rescale commit'lenene kadar rol commit'leri `validate`'ten geçmez.

## Geri alma

Rol, yol veya story kuralı ihlali: `git revert` ile geri alınır, commit
`Komuta-Revert: <sha>` taşır. Secret ihlali: kayıt durur, orkestratör veya insan
`node .komuta/harness/bin/komuta-agents scrub <sha>` ile kaydedilmemiş zinciri yerelde yeniden kurar; secret yine
de döndürülmelidir.

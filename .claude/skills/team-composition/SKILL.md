---
name: team-composition
description: Use after a reviewed assessment decides compose, or when a rescale changes the tier. Run the deterministic composer, check each included and excluded role's reason against the scores, then sync the platform files.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/team-composition/SKILL.md; elle düzenlemeyin -->

# Ekip kurma

Kuralların tek kaynağı `lib/composer.mjs`'dir; bu skill kuralları kopyalamaz.

## Adımlar

1. `npm run team -- compose` `team.yaml` ve `team/agents/<örnek>.md` dosyalarını yazar.
2. `team.yaml`'ı oku. Her dahil ve hariç rolün `because` gerekçesinin değerlendirmedeki
   puanlara uyduğunu kontrol et. Uymayan gerekçe composer hatasıdır: düzeltme, insana
   bildir.
3. Değişmezleri doğrula: teslimatta orkestratör, reviewer (hesap ve kişisel veri olmayan
   S'de developer kendi işini inceler, reviewer yoktur) ve en az bir uygulama developer'ı;
   keşifte yalnız orkestratör ve product-analyst. `npm run agents:validate`
   bunu denetler.
4. Bounded context sayısını kontrol et: M'de tek context tek `fullstack-dev`, iki ve daha
   çok context ayrı backend ve frontend developer'ı demektir.
5. `npm run agents:sync` platform dosyalarını üretir; `npm run agents:check` temiz olmalı.
6. Ekip değişikliğini `Komuta-Story: none` trailer'lı bakım commit'iyle kaydet.

## Ölçü

Ekip talebin büyüklüğündedir. Kural dışı rol ekleme veya çıkarma insan kararıdır; o
zaman `team.yaml` `history`'sine `trigger: manual` ve gerekçe yazılır.

Reasoning seviyesi rol kataloğundan gelir; model adı yazılmaz. Platform eşlemesi
`.komuta/harness/models.yaml`'dadır.

---
name: code-review
description: Use when reviewing a story's diff. Review independently against the acceptance criteria and the house rules, run the checks yourself, grade each finding and set review-verdict with evidence.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/code-review/SKILL.md; elle düzenlemeyin -->

# Kod incelemesi

Bağımsızlık kuraldır: yazarın notlarını kanıt saymazsın, farkı ve çalışan kontrolleri
kanıt sayarsın.

## Girdiler

Story (`## Spec` kabul kriterleri ve `files`), dal farkı (`node .komuta/harness/bin/komuta-agents diff`), `AGENTS.md`.

## Sıra

1. `npm run check`'i kendin koş; çıkış kodunu ve özeti not et.
2. Her kabul kriteri için onu sınayan testi bul. Test yoksa bulgu.
3. Farkı katman katman oku:
   - doğruluk: kenar durumları, hata yolları, eşzamanlılık, boş ve büyük girdi;
   - katman kuralları: handler ince, iş kuralı serviste, veritabanı yalnız repository'de;
   - sınırda doğrulama, problem details hataları, yapılandırma tek modülden;
   - migration: yeni dosya, veri kaybı yok;
   - UI: tasarım sistemi, token'lar, dört durum, erişilebilirlik, 375 px;
   - kopya kod, ölü kod, `any`, yutulmuş hata, eklenmiş yorum satırı;
   - yalnız `files` ve rolün yazma alanı değişmiş mi.
4. `security-required` ise ve ekipte security-reviewer yoksa `security-review`'u da yürüt.

## Bulgu biçimi

`## Review`'a her bulgu için: önem (`blocker | major | minor | nit`), `dosya:satır`,
ne yanlış, nasıl yeniden üretilir, öneri.

- **blocker:** veri kaybı, güvenlik açığı, kabul kriteri karşılanmıyor, check kırmızı.
- **major:** yanlış davranış veya kural ihlali, testsiz önemli yol.
- **minor:** bakım veya okunurluk sorunu.
- **nit:** zevk; onayı engellemez.

## Karar

- blocker veya major varsa `review-verdict: changes-requested`, durum
  `changes-requested`, `review-rounds` +1.
- Yoksa `review-verdict: approved`; quick'te `done`, standard ve full'de `qa`.

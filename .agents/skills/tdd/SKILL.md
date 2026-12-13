---
name: tdd
description: Use before writing any implementation code for a story, a bug fix or a behaviour change. Write the failing test first, watch it fail for the right reason, then write the smallest code that passes.
license: MIT
metadata:
  source: "obra/superpowers skills/test-driven-development (MIT, Copyright (c) 2025 Jesse Vincent); red-green-refactor pattern adapted, text rewritten"
---
<!-- GENERATED — kaynak: .komuta/harness/skills/tdd/SKILL.md; elle düzenlemeyin -->

# Test önce

Kural: başarısız bir test görmeden üretim kodu yazılmaz. Testin kırıldığını görmediysen,
doğru şeyi test edip etmediğini bilmiyorsun.

## Döngü

1. **Kırmızı.** Bir kabul kriterini ya da hatayı tek bir testle yaz. Test adı davranışı
   söyler (`rejects an appointment that overlaps another`), uygulamayı değil.
2. **Kırıldığını doğrula.** Testi koş. Beklenen nedenle kırılmalı: eksik davranış, yazım
   hatası veya içe aktarma hatası değil. Yanlış nedenle kırılıyorsa testi düzelt.
3. **Yeşil.** Testi geçiren en küçük kodu yaz. Henüz istenmeyen seçenek, genelleme veya
   yardımcı ekleme.
4. **Geçtiğini doğrula.** Bu testi ve ilgili paketin bütün testlerini koş.
5. **Düzenle.** Tekrarı kaldır, adları düzelt; testler yeşil kalmalı. `npm run duplicates`
   kopya kodu yakalar.

## Bu projede

- Backend: `backend/tests/`, `node:test`, bellek içi repository'ler. Route testi HTTP
  sözleşmesini, servis testi iş kuralını sınar.
- Frontend: bileşenin yanındaki `*.test.tsx`; dört durumu (yükleniyor, boş, hata, dolu)
  ayrı ayrı sına.
- Sözleşme değişikliği önce `packages/contracts`'ta; iki taraf tip denetleyicisini izler.
- Hata düzeltmesinde önce hatayı yeniden üreten test, sonra düzeltme.

## Durdur ve geri dön

- Önce kodu yazdın: sil, testten başla. "Referans olarak tutmak" yok.
- Test ilk koşuda geçti: davranış zaten vardı ya da test yanlış şeye bakıyor. İncele.
- Mock'u test ediyorsun: gerçek davranışı sınayan bir girdi/çıktı testine dön.
- İstisna yalnız insanın onayıyla: tek kullanımlık prototip, üretilmiş kod, yapılandırma.

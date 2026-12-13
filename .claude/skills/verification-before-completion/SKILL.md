---
name: verification-before-completion
description: Use before saying work is done, fixed or passing, before moving a story to in-review, qa or done, and before a commit. Run the proving command now and quote its result.
license: MIT
metadata:
  source: "obra/superpowers skills/verification-before-completion (MIT, Copyright (c) 2025 Jesse Vincent); evidence-before-claims gate adapted, text rewritten"
---
<!-- GENERATED — kaynak: .komuta/harness/skills/verification-before-completion/SKILL.md; elle düzenlemeyin -->

# Bitti demeden önce doğrula

Kural: bu görevde koşulmuş bir komutun çıktısı yoksa "geçiyor", "düzeldi" veya "bitti"
denmez.

## Kapı

1. **Hangi komut kanıtlar?** İddiayı kanıtlayan komutu seç.
2. **Şimdi koş.** Tamamını, taze; önceki koşunun çıktısı sayılmaz.
3. **Oku.** Çıkış kodunu, başarısız ve atlanan sayısını oku.
4. **Karşılaştır.** Çıktı iddiayı doğruluyor mu? Doğrulamıyorsa gerçek durumu yaz.
5. **Sonra yaz.** İddiayı kanıtla birlikte story'ye yaz.

| İddia                    | Kanıt                                                    | Yetmez                         |
| ------------------------ | -------------------------------------------------------- | ------------------------------ |
| Testler geçiyor          | `npm test` çıktısı, 0 başarısız                          | önceki koşu, "geçmeli"         |
| Kontroller temiz         | `npm run check` çıkış kodu 0                             | yalnız lint                    |
| Hata düzeldi             | önce kırılan test şimdi geçiyor                          | kod değişti                    |
| Kabul kriteri karşılandı | her kriter için test veya gözlem                         | testlerin genel olarak geçmesi |
| UI hazır                 | önizleme masaüstü ve 375 px, açık ve koyu temada bakıldı | derleme geçti                  |
| Başka rol işi bitirdi    | dal farkı ve story bölümü                                | rolün "tamam" mesajı           |

## Uyarı işaretleri

"Galiba", "muhtemelen", "çalışıyor olmalı" yazıyorsan, kanıtı koşmadan memnuniyet
bildiriyorsan veya kısmi kontrolden genelleme yapıyorsan dur ve kapıya dön.

Çıktıyı `## Dev notes`, `## Review` veya `## QA results`'a kısaltarak koy: komut, çıkış
kodu, özet satırı.

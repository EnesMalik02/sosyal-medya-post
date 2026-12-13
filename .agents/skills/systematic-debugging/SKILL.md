---
name: systematic-debugging
description: Use when a test fails, a command errors or the app behaves unexpectedly, before changing any code. Find and prove the root cause first, then fix it with a test.
license: MIT
metadata:
  source: "obra/superpowers skills/systematic-debugging (MIT, Copyright (c) 2025 Jesse Vincent); four-phase pattern adapted, text rewritten"
---
<!-- GENERATED — kaynak: .komuta/harness/skills/systematic-debugging/SKILL.md; elle düzenlemeyin -->

# Sistematik hata ayıklama

Kural: kök neden bulunmadan düzeltme yapılmaz. Belirtiyi bastırmak hatayı saklar.

## 1. Kök neden

- Hata mesajını ve yığın izini sonuna kadar oku; dosya ve satırı not et.
- Hatayı her seferinde yeniden üret. Üretemiyorsan veri topla, tahmin etme.
- Son değişikliğe bak: `node .komuta/harness/bin/komuta-agents status`, dal farkı, yeni bağımlılık, yapılandırma.
- Çok katmanlı akışta (UI → API → servis → repository → veritabanı) her sınırda giren ve
  çıkan değeri gözle, hangi katmanda bozulduğunu bul.
- Kötü değeri geriye doğru izle: nereden geliyor, kim çağırıyor, ilk nerede yanlış.

## 2. Desen

Aynı kod tabanında çalışan benzer bir örnek bul ve farkları tek tek listele. "Bu fark
önemsiz" deme; her farkı ele.

## 3. Hipotez

Tek bir hipotez yaz: "X'in nedeni Y, çünkü Z." En küçük değişiklikle sına; aynı anda tek
değişken. Tutmadıysa geri al ve yeni hipotez kur, üstüne değişiklik yığma.

## 4. Düzeltme

1. Hatayı yeniden üreten başarısız testi yaz (`tdd`).
2. Kök nedeni düzelten tek değişikliği yap.
3. Testi ve ilgili paketin bütün testlerini koş.
4. Üç düzeltme denemesi tutmadıysa dur: sorun mimaridedir. Bulguları story'nin
   `## Dev notes`'una yaz ve orkestratöre `blocked` öner.

## Kayıt

`## Dev notes`'a belirtiyi, kök nedeni, kanıtı ve testi yaz. Secret değeri, token veya
bağlantı dizesi yazma; gerekirse adını yaz.

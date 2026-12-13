---
name: security-review
description: Use when a story is marked security-required, or touches authentication, authorization, payments, personal data, file upload, external input or secrets. Checklist for the Security section and security-verdict.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/security-review/SKILL.md; elle düzenlemeyin -->

# Güvenlik incelemesi

`## Security` bölümünün sahibi yürütür: ekipte security-reviewer varsa o, yoksa
reviewer. Liste iki rol için aynıdır.

## Tehdit modeli

Kısa yaz: varlık (ne korunuyor), aktör (kim saldırabilir), giriş noktası (hangi route,
form, dosya, entegrasyon), güven sınırı.

## Kontrol listesi

- [ ] **Kimlik doğrulama:** korunan her route kimlik ister; oturum süresi ve çıkış doğru.
- [ ] **Yetkilendirme:** her sorgu ve değişiklik çağıranın sahipliğini veya rolünü denetler;
      başka kiracının veya kullanıcının kaydına id tahminiyle ulaşılamaz (çok kiracılı
      üründe her repository sorgusu kiracı filtresi taşır).
- [ ] **Girdi:** her istek gövdesi ve parametre paylaşılan şemayla doğrulanır; SQL yalnız
      parametreli; HTML çıktısı kaçırılır; dosya yüklemede tür ve boyut sınırı.
- [ ] **Secret:** değer koda, migration'a, teste, log'a veya story'ye girmemiş; yalnız
      yapılandırma modülünden okunur; `.env` dosyaları commit'te yok.
- [ ] **Hata ve log:** problem details iç ayrıntı sızdırmıyor; log'da parola, token veya
      kişisel veri yok.
- [ ] **Kişisel veri (KVKK/GDPR):** toplanan alanlar gerekli olanla sınırlı; saklama süresi,
      silme ve dışa aktarma yolu tanımlı; açık rıza gereken yerde var.
- [ ] **Ödeme:** kart verisi uygulamaya girmez, sağlayıcının barındırdığı form veya token
      kullanılır; webhook imzası doğrulanır; tutar sunucuda hesaplanır.
- [ ] **Bağımlılık:** yeni paket gerekli, bakımlı ve sürümü sabitlenmiş.
- [ ] **Kötüye kullanım:** giriş, kayıt, parola sıfırlama ve pahalı uçlarda hız sınırı.

## Karar

Her madde ya kanıtla (test, `dosya:satır`) geçti ya da bulgu olarak yazıldı. Bulgu
varsa `security-verdict: changes-requested`; yoksa `approved`. Secret görürsen değerini
yazma; dosyayı ve satırı yaz, orkestratöre döndürme (rotation) gerektiğini bildir.

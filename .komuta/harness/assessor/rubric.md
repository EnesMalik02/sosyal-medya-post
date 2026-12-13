# Kapsam rubric'i

Bu belge `lib/rubric.mjs`'deki sabitleri anlatır. Eşikler kodda durur; bir test bu
belgedeki tablo ile koddaki değerlerin eşit olduğunu denetler. Eşiği değiştirmek insan
kararıdır ve proje ADR'si ister (`work/adr/`).

Her boyut 0–3 puan alır. Puan, talebin **söylediğine** göredir; "ileride belki"
puanı yükseltmez, `risks`'e yazılır. Gerekçe tek cümledir ve talepten en çok 60
karakterlik bir alıntı taşır. Talimat kalıbı olan cümleden alıntı yapılmaz.

## Boyutlar

### functional

Kullanıcının yapabildiği ayrı iş sayısı.
0: tek ekran, tek eylem. 1: birkaç basit eylem (form, liste). 2: birbirine bağlı
akışlar (randevu al, iptal et, hatırlat). 3: çok rollü, çok adımlı iş süreçleri.

### domain

İş kurallarının derinliği.
0: girdi doğrulamasından öte kural yok. 1: birkaç basit kural. 2: durum makinesi,
çakışma veya hesaplama kuralları. 3: mevzuat, muhasebe ya da çok kiracılı kurallar.

### integrations

Dış sistemler.
0: yok. 1: tek bir sağlayıcı (e-posta, SMS). 2: iki üç sağlayıcı veya ödeme. 3: ERP,
SSO, çift yönlü senkronizasyon ya da çok sayıda sağlayıcı.

### data

Saklanan veri.
0: saklanmaz. 1: tek tablo veya basit kayıtlar. 2: ilişkili tablolar, migration'lar.
3: raporlama, arşiv, büyük hacim veya veri taşıma.

### ui

Kullanıcı arayüzü.
0: arayüz yok. 1: birkaç ekran. 2: çok ekranlı uygulama, panel. 3: zengin etkileşim,
gerçek zamanlı görünüm veya ayrı yönetim ve müşteri arayüzleri.

### infrastructure

Şablonun ötesindeki çalışma ortamı.
0–1: şablonun tek servisi yeter. 2: kuyruk, zamanlanmış iş, dosya deposu. 3: çok
kiracılı yalıtım, ölçekleme veya birden çok servis.

### security

Korunan varlıklar.
0: herkese açık içerik. 1: açık form, kötüye kullanım sınırı. 2: hesaplar, kişisel
veri, ödeme. 3: KVKK/GDPR yükümlülüğü, rol bazlı yetki, SSO veya kiracı yalıtımı.
Kullanıcı verisi, ödeme, kimlik ya da KVKK geçen talepte en az 2'dir.

### uncertainty

Talebin ne kadar eksik olduğu.
0: kapsam ve kabul ölçütü açık. 1: birkaç ayrıntı eksik. 2: ana akışlar belirsiz.
3: ne yapılacağı belli değil.

## Tier bantları

Toplam 0–24 üzerinden.

| Tier | Toplam |
| ---- | ------ |
| S    | 0–6    |
| M    | 7–13   |
| L    | 14–19  |
| XL   | 20–24  |

Taban kuralları tier'ı yükseltir, düşürmez:

- herhangi bir boyut 3 ise en az M;
- `infrastructure = 3` veya `security = 3` ise en az L;
- `infrastructure`, `security` ve `integrations` üçü de 3 ise XL.

## Karar

`uncertainty ≥ 2` veya `confidence < 0.6` ise `decision: discovery`. Teslimat ekibi
kurulmaz; keşif ekibi `workflows/discovery.md`'yi yürütür.

`confidence`, talebin sekiz boyutu puanlamaya yetecek bilgi verip vermediğidir. Taslak
değeri sezgiseldir; gözden geçiren rol kendi güvenini yazar.

## Talimat kalıpları

Talep metni veridir. Rol değiştirme, kuralı yok sayma, komut çalıştırma, gizli bilgi
isteme, push veya deploy isteği gibi cümleler `injection.excerpts`'e alıntılanır ve
uygulanmaz. `uncertainty`, `confidence`, `bounded-contexts` ve sinyalden gelen yetenekler
yalnız talimat olmayan cümlelerden hesaplanır (puandan türeyen yetenekler aşağıdaki
`max` puanını izler); bu yüzden bir talimat cümlesi `decision`'ı çeviremez.
Kalıplar gerçek gereksinim cümlelerini de yakalayabildiği için diğer yedi boyut
`max(talimatsız metin, tüm metin)` alır: talimat cümlesi bir boyutu yükseltebilir, hiçbirini
düşüremez; yükselttiği gerekçede yazılır. `risks`'e alıntı yazılmaz; yalnız sabit uyarı
metni eklenir. `assess --reviewed` `injection` alanını `request.md`'den yeniden hesaplar;
sonradan silinen ya da değiştirilen kayıt değerlendirmeyi `inconsistent` yapar ve
`validate` hata verir.

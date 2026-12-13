# Kalibrasyon

Her proje bittiğinde (bütün story'ler `done` ya da insan kararıyla `cancelled`)
orkestratör tahmini gerçekleşenle karşılaştırır. Amaç rubric'i ve composer'ı
zamanla doğrultmaktır; tek bir projeye göre eşik değiştirilmez.

## Adımlar

1. `npm run team -- usage --calibration` çıktısını `work/retro.md` sonuna ekle.
2. **Sapma** satırını doldur: tahmin edilen tier ile işin gerçek büyüklüğü arasındaki fark
   ve yanlış puanlanan boyut. Ölçüler: story sayısı, review turu, bütçe oranı, ekip
   sürümlerindeki tetikleyiciler (`scope-change`, `review-churn`, `budget`).
3. **Öneri** satırını doldur: rubric bandı, taban kuralı ya da composer kuralı için
   önerin. Öneri kararı insanındır.

## Okuma kılavuzu

| Belirti                                            | Olası neden                                     |
| -------------------------------------------------- | ----------------------------------------------- |
| Bütçe %50'nin altında, story'ler tek turda geçti   | tier yüksek tahmin edildi                       |
| `review-churn` veya `budget` tetikleyicisi çalıştı | tier düşük veya eksik rol                       |
| Keşiften sonra tier iki basamak değişti            | belirsizlik düşük puanlandı                     |
| Ekipte hiç iş almayan rol oldu (`idle-role`)       | composer koşulu bu talep tipi için fazla geniş  |
| Security story'leri geç bulundu                    | `security` puanı veya `security-required` eksik |

Birden çok projede aynı belirti görülürse rubric veya composer değişikliği şablon
için ayrı bir iş olarak önerilir.

---
name: repo-conventions
description: Use before planning or changing code, configuration or documents in this repository. Summarises where things live, the layer rules and the commands the house standard requires.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/repo-conventions/SKILL.md; elle düzenlemeyin -->

# Depo kuralları

Kaynak `AGENTS.md`'dir; bu skill onun yerine geçmez, nereye bakacağını gösterir. Çelişki
olursa `AGENTS.md` ve `.komuta/CONTEXT.md` kazanır.

## Yapı

- `packages/contracts/src/`: API sözleşmesi (zod şemaları ve tipler). Şekil önce burada
  değişir.
- `backend/src/features/<ad>/`: `<ad>.routes.ts` → `<ad>.service.ts` →
  `<ad>.repository.ts`. İş kuralı serviste, veritabanı yalnız repository'de.
- `backend/src/config.ts`: ortam değişkenlerini okuyan tek yer.
- `backend/migrations/`: sürümlü SQL; yeni değişiklik yeni dosya.
- `frontend/src/features/<ad>/`: `api.ts`, hook'lar, bileşenler, testler, `index.ts`.
  Başka feature'a yalnız `index` üzerinden girilir.
- `frontend/src/components/ui/`: tasarım sistemi ilkelleri; eksik ilkel eklenir, tek
  seferlik bileşen yazılmaz.

## Kurallar

- Her sınırda paylaşılan şemayla doğrula; hatalar RFC 9457 problem details.
- Sabit renk, piksel, secret veya URL yok; semantik token ve yapılandırma kullan.
- Yeni framework, durum kütüphanesi, CSS sistemi veya ORM insana sorulmadan eklenmez.
- Kopya kod yok; önce mevcut yardımcıyı bul ve genişlet.
- Yorum satırı ekleme; adlar ve küçük fonksiyonlar kodu açıklar.

## Komutlar

`npm run check` her şeyi koşar. Tek tek: `npm test`, `npm run lint`, `npm run typecheck`,
`npm run duplicates`, `npm run migrate`, `npm run build`. Biçimlendirme yalnız commit'e
girecek dosyalarda: `npx prettier --write <dosyalar>`.

## Ekip dosyaları

- Elle yazılan kaynaklar `.komuta/`'dadır. Üretilen platform dosyalarını düzenleme; kaynağı
  değiştir ve orkestratör `npm run agents:sync` koşsun.
- `.komuta/sandbox.json` ve `.komuta/harness/**` hiçbir rolün yazma alanında değildir.

<!-- GENERATED — kaynak: .komuta/harness/skills/visual-design/references/foundation.md; elle düzenlemeyin -->

# Görsel tasarım: yazı tipleri ve temel

## Yazı tipleri

Yazı tipi önerileri (hepsi Türkçe karakter taşır):

| Karakter                  | Paketler                                                                       |
| ------------------------- | ------------------------------------------------------------------------------ |
| Geometrik, enerjik        | `outfit`, `sora`, `urbanist`, `lexend`, `unbounded` (yalnız başlık)            |
| Sıcak, dost canlısı       | `plus-jakarta-sans`, `figtree`, `nunito`, `dm-sans`, `rubik`                   |
| Kurumsal, güvenilir       | `inter`, `manrope`, `onest`, `instrument-sans`, `work-sans`, `red-hat-display` |
| Karakterli grotesk        | `bricolage-grotesque`, `space-grotesk`, `schibsted-grotesk`                    |
| Zarif, editoryal (başlık) | `fraunces`, `playfair-display`, `newsreader`, `source-serif-4`, `lora`         |

## Temeli uygulama adımları

Ekipte temel story'sinin `files` listesinde `frontend/package.json`, `package-lock.json`,
`frontend/index.html`, `frontend/public/**`, `frontend/src/main.tsx`, `frontend/src/app/**`,
`frontend/src/styles/**` ve `frontend/src/components/**` vardır.

1. Yazı tiplerini sabit sürümle kur: `npm i -E -w frontend @fontsource-variable/<ad>`.
   `node_modules/@fontsource-variable/<ad>/files` altında `latin-ext` dosyası olduğunu gör.
   CSS'teki aile adı `"<Ad> Variable"` biçimindedir (örneğin `"Outfit Variable"`).
2. `frontend/src/styles/globals.css`: `@import` satırları, `--font-sans` ve `--font-heading`,
   iki temanın bütün renk token'ları, `--radius`, gölge ve gradient token'ları brief'teki
   değerlerle. Bileşenlerde renk ya da piksel sabit yazma; yeni bir değer gerekiyorsa token
   ekle.
3. `components/ui` ilkellerini (düğme, kart, girdi, rozet) bileşen diline göre güncelle; dokunmatik
   ekranda 44 px kuralını koru.
4. Uygulama kabuğunu (üst çubuk, gezinme, alt bilgi) brief'teki düzenle kur; logo işaretini,
   favicon'u ve sayfa başlığını ekle. Ürün hazır fotoğraf kullanıyorsa alt bilgi, görsellerin
   klasöründeki `CREDITS.json` dosyasının `footer` listesindeki her satırı ürünün dilinde,
   kaynağına (`url`) ve varsa lisansına (`licenseUrl`) bağlantıyla gösterir
   (ör. "Fotoğraflar: Pexels"); Openverse görseli varsa "Images via
   Openverse" satırı ile her görselin sahibi ve lisansı da buradadır.
   Şablonun geçici başlangıç sayfası (`frontend/src/app/start-page/`) ürünün parçası değildir:
   `frontend/src/app/routes.tsx` `StartPage` yerine ürünü gösterir, klasör testiyle silinir;
   metni ve görünümü ürüne taşınmaz.
5. Hareketi CSS geçişleri ve `@keyframes` ile yaz; framer-motion gibi bir hareket kütüphanesi
   kurma.

## Örnek veri

İlk açılışta ekranlar dolu görünür: ürüne özgü, gerçekçi örnek veri (ad, fiyat, tarih)
backend'deki bir seed'den gelir (örneğin `backend/src/db/seed.ts`, testlerin kurduğu
uygulamadan değil sunucu açılışından çağrılır). Seed yalnız
`SANDBOX_PREVIEW_HOST` ortam değişkeni tanımlıyken (onu yalnız Komuta alanı verir, yayındaki
servis vermez) ve veritabanı boşken çalışır; migration değildir, arayüze gömülmez. Boş durum
yine kurulur ve test edilir. Seed'i backend sahibi story yazar.

---
name: visual-design
description: Use before the first screen of a product is built, when a project has no design brief yet, or when the user asks for a new look. Turns the request into a concrete, product-specific design brief (type, colour, layout, imagery, depth, motion, one signature detail), applies its foundation to the code and reviews the result against it.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/visual-design/SKILL.md; elle düzenlemeyin -->

# Görsel tasarım

Şablonun görünümü (Geist, nötr palet, ortalanmış tek sütun) bir başlangıç noktasıdır, ürünün
görünümü değildir. Her ürün kendi kimliğiyle çıkar: kuaför randevusu, muhasebe paneli ve oyun
lobisi aynı sayfa gibi görünmez. Bu skill ilk ekrandan önce bir kez koşar; kullanıcı yeni bir
görünüm isteyince yeniden koşar.

Çıta: ürünü ilk açan kişi "vay" demeli. Özenli ama sıradan, iyi yapılmış bir şablon gibi duran
sayfa bu çıtayı geçmez; ilk ekran ürünün vitrinidir.

Kullanıcıya soru sorma: kararları sen ver, kısaca bildir, devam et; değişiklik isterse brief'i
güncelle ve yeniden uygula.

Ekipte adım 1'i ux-designer, adım 2'yi orkestratör, 3–5'i arayüz story'leri yapar; ekip yoksa
hepsini sen yaparsın.

## 1. Brief'i yaz

Önce `node .komuta/harness/bin/komuta-agents design-direction` çalıştır: çekilen yön (zemin,
vurgu, yazı tipleri, yüzeyler) brief'in başlangıcıdır; alışkanlığınla değiştirme. Ürünün dünyasıyla açıkça çelişiyorsa nedenini brief'e yaz ve bir kez `--reroll` ile
yeniden çek.

`.komuta/work/ux/design.md` dosyasını aşağıdaki başlıklarla yaz. Her satır somut bir karar
olsun; "modern", "temiz", "kullanıcı dostu" gibi her ürüne uyan sözcükler karar sayılmaz.

- **Kişilik.** Üç sıfat ve ürünün kime, hangi anda hitap ettiği. Örnek: "sıcak, özenli, hızlı;
  telefonundan iki dakikada randevu alan müşteri".
- **Tipografi.** Bir başlık ve bir metin yazı tipi (aynı aile olabilir ama bilinçli seçilmiş),
  başlık ölçeği (h1 masaüstü/telefon), satır aralığı ve harf aralığı. Yazı tipleri
  `design-direction` çıktısından; başka bir `@fontsource-variable/*` paketi ancak Türkçe
  karakterleri (ğ ş ı İ ç ö ü) taşıdığını doğruladıysan.
- **Renk.** Açık ve koyu tema için `oklch` değerleriyle: zemin, yüzey, metin, soluk metin,
  birincil, vurgu ve bir marka geçişi (gradient). Önce
  `.komuta/harness/skills/visual-design/references/palette.md` dosyasını oku: renk ürünün
  dünyasından gelir, bir yön seçilir, vurgu ekranın en çok %10'unu kaplar.
- **Düzen.** Her ana ekran için bir yerleşim kalıbı ve nedeni: asimetrik iki kolonlu hero,
  bento ızgara, kenar çubuklu panel, adım adım sihirbaz, kart akışı… Ortalanmış tek sütun
  ancak gerekçesi varsa. Bölümler aynı zeminde art arda dizilmez: en az bir tam genişlikte bant
  (koyu ya da renkli zemin, gradient, görsel) ritmi kırar. Geniş ekranda içerik 1200–1280 px'e
  kadar genişler; görseller kabın kenarından taşabilir, sayfa yatay
  kaymaz (`overflow-x: clip`). Yapışkan çubukların zemini opaktır ya da
  `backdrop-blur` taşır; altındaki içerik okunmaz.
- **İlk ekran anı.** Açılış ya da vitrin ekranının masaüstünde (1440×900) ve telefonda (375×812)
  ilk görünen alanı için: ekranın en az %40'ını kaplayan zengin görsel, iri ve karakterli bir
  başlık anı (büyük ölçek, renkli ya da gradientli vurgu kelimesi), giriş koreografisi ve göze
  çarpan tek bir ana eylem. İlk ekranı çalışan bir panel olan üründe görsel, ürünün canlı
  verisidir (grafik, takvim, harita); bant ve kaydırma kuralı orada uygulanmaz.
- **Görsel malzeme.** Hero ve boş durumlar ne gösterecek: kullanıcının verdiği görseller;
  ürünün kendisini gösteren canlı bir önizleme (gerçek bileşenlerle kurulmuş örnek kart, takvim,
  fiş); CSS/SVG ile çizilmiş şekiller, desenler, gradient mesh. Hazır (stok) fotoğraf yalnız
  havayı kurar: ilk ekran, tam genişlikte bantlar, bölüm arka planları. Sohbetteki
  `komuta_search_sandbox_images` aracıyla (ajan olarak çalışıyorsan `search_images` ile)
  İngilizce ara, küçük resimlere bakıp gerçekten o havayı göstereni seç, aracın verdiği
  `komuta-images add` komutunu SLUG'ı kısa bir adla, KIND'ı hero, card ya da thumb ile
  değiştirip alanda çalıştır. Adres uydurma, görseli başka yoldan indirme, başka siteden bağlama.
  Ürün kartları, katalog ve menü öğeleri, satılan hiçbir şey hazır fotoğraf göstermez: sahibin
  kendi fotoğrafları gelene kadar `komuta-images illustration --as SLUG --kind product` ile
  yazılan SVG'yi ürüne göre geliştir. Arama uygun bir şey bulmazsa, araç yoksa ya da hata
  verirse (kullanılamıyor, sınır aşıldı) aynı komutla (`--kind hero`, `card` ya da `thumb`)
  SVG çizim kur. Altbilgi `CREDITS.json` içindeki `footer` listesinin her satırını ürünün
  dilinde, kaynağına (`url`) ve varsa lisansına (`licenseUrl`) bağlantıyla gösterir
  (ör. "Fotoğraflar: Pexels"); Openverse görseli
  kullanıldığında "Images via Openverse" satırı ve görselin sahibi ile lisansı da oradadır.
  Hazır yüzler sahte müşteri yorumu olmaz. Fotoğraf `<img>`'leri
  width/height ve `object-fit: cover` taşır; hero dışındakiler `loading="lazy"`. Gri kutu,
  "görsel buraya" ve lorem yok. Görsel katmanlıdır: en az üç derinlik katmanı (arka plan dokusu,
  ana nesne, üstünde duran kart ya da rozet), gölge, üst üste binme. Birkaç düz, tek renkli şekil
  görsel sayılmaz. Menü ve katalogda öne çıkan öğeler görselli kartlardır.
- **Derinlik ve yüzeyler.** Köşe yarıçapı, kenarlık, gölge katmanları, gerekiyorsa cam
  (backdrop-blur) ya da doku. Kartlar arasında hiyerarşi: hepsi aynı beyaz kutu olmaz.
- **Hareket.** İlk ekran yüklenince öğeler sırayla belirir (opacity ve transform, toplam en çok
  700 ms); bölümler kaydırınca bir kez görünür olur ve görünür kalır (IntersectionObserver); hero görselinde en çok 5 sn
  süren yavaş, küçük bir hareket (yüzme, parıltı) vardır; hover ve basma tepkilerinin süresi ve
  easing'i bellidir. İçerik JS olmadan da görünür; gizleme yalnız gözlemci bağlanınca eklenen bir
  sınıfla yapılır. Hepsi `prefers-reduced-motion` ile kapanır.
- **İmza detay.** Ürünü hatırlatan tek bir öğe: fiş biçiminde randevu özeti, canlı doluluk
  çubuğu, el yazısı vurgu, ürün rengiyle parlayan seçili durum…
- **Bileşen dili.** Birincil/ikincil düğme, kart, girdi, gezinme ve rozet nasıl görünür.
- **Ses tonu.** Başlık ve düğme metinlerinin dili; kısa örnekler.
- **Kimlik.** Ürünün adı, basit bir SVG logo işareti, favicon ve sayfa başlığı. Şablonun adı ve
  ikonu kalmaz.

## 2. Görünüm yönünü kaydet ve bildir

`.komuta/CONTEXT.md` içindeki `## Visual direction` bölümüne brief'in 3–4 cümlelik özetini ve
`.komuta/work/ux/design.md` bağlantısını yaz. Kullanıcıya aynı özeti, dosya ve komut adı
olmadan, kendi dilinde söyle.

## 3. Temeli uygula

Ekranlardan önce, ayrı bir değişiklik olarak. Ekipte bu iş ilk arayüz story'sidir; diğer
arayüz story'leri `depends-on` ile onu bekler.

Şimdi `.komuta/harness/skills/visual-design/references/foundation.md` dosyasını oku ve adımlarını uygula
(story'nin `files` listesi de orada): yazı tiplerini sabit sürümle kur, `globals.css`
token'larını brief'teki değerlerle yaz, `components/ui` ilkellerini bileşen diline göre güncelle,
uygulama kabuğunu, logoyu, favicon'u ve sayfa başlığını kur.

## 4. Ekranları kur

Her ekran brief'teki düzen kalıbını, görsel malzemeyi ve hareketi kullanır. Veri yükleyen her
ekran dört durumu (yükleniyor, boş, hata, dolu) aynı dille gösterir; boş durum da tasarlanmış
bir ekrandır.

İlk açılışta ekranlar ürüne özgü, gerçekçi örnek veriyle dolu görünür (seed kuralları
foundation.md içinde); boş durum yine kurulur ve test edilir.

Metin yalnız çalışan özelliği anlatır; hatırlatma, e-posta, SMS ya da ödeme yapılmadıysa vaat
edilmez.

## 5. Gözden geçir

Önizlemeyi masaüstünde ve 375 px telefonda, açık ve koyu temada aç: alanda `komuta-preview`
varsa `komuta-preview check / <yollar>` görüntüleri ve sorunları verir, `komuta-preview flow
<betik>` akışı yürütür. Önizlemeyi göremiyorsan bunu söyle (ekipte orkestratöre, yoksa
kullanıcıya) ve bakmasını iste; görmediğin ekranı "güzel" diye bildirme.

Önce vay testi: kullanıcıya ilk ekranın hazır olduğunu söylemeden önce masaüstü ve telefon
görüntüsüne bak ve sor: bunu isteyen kişi ilk açtığında "vay" der mi, yoksa özenli bir şablon mu
sanır? Emin değilsen ilk ekranı yeniden yap (en çok iki kez). Sonra
`.komuta/harness/skills/visual-design/references/review.md` dosyasını oku; listedekilerden biri doğruysa
düzelt ve yeniden bak.

Gözden geçirmenin sonucunu (neye bakıldı, ne düzeltildi) story'nin `## Dev notes` bölümüne ya
da ekip yoksa `.komuta/CONTEXT.md` **Done** satırına yaz.

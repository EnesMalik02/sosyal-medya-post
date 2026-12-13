<!-- GENERATED — kaynak: .komuta/harness/skills/visual-design/references/review.md; elle düzenlemeyin -->

# Görsel tasarım: gözden geçirme listesi

Aşağıdakilerden biri doğruysa düzelt ve önizlemeye yeniden bak:

- Şablonun yazı tipi ve renkleri değişmeden duruyor.
- Önizleme hâlâ şablonun geçici başlangıç sayfasını ("Siteniz burada şekillenecek" / "Your site
  will take shape here") gösteriyor ya da `frontend/src/app/start-page/` klasörü duruyor.
- Sayfa ortalanmış bir sütun ve art arda dizilmiş aynı görünüşlü beyaz kartlardan ibaret.
- İlk ekranda ürünü anlatan görsel (önizleme, illüstrasyon, fotoğraf) yok, ekranın %40'ından
  azını kaplıyor ya da birkaç düz, tek renkli şekilden ibaret.
- Açılış ya da vitrin ekranında sayfa açılırken hiçbir şey hareket etmiyor; bölümler kaydırınca
  belirmiyor.
- Görünüşüyle seçilen bir ürünün menüsü ya da kataloğu yalnız metin satırlarından oluşuyor.
- Bir ürün kartında, katalog ya da menü öğesinde ya da satılan bir şeyde hazır (stok) fotoğraf
  var; bunlar sahibin fotoğrafını ya da ürüne göre geliştirilmiş bir SVG çizimi gösterir.
- İlk ekranın ya da bir bandın havası için arama aracı varken fotoğraf aranmamış ya da fotoğraf
  istenen havayı değil başka bir şeyi gösteriyor.
- Bir fotoğraf (kullanıcının verdiği hariç) başka bir siteden bağlanmış (projede değil),
  `komuta-images add` dışında bir yolla indirilmiş ya da
  `frontend/public/images/CREDITS.json` içinde kaydı yok; altbilgi o dosyanın `footer`
  listesindeki satırları (Pexels, Pixabay, "Images via Openverse" ve her Openverse görselinin
  sahibi ile lisansı) kaynak (`url`) ve varsa lisans (`licenseUrl`) bağlantılarıyla göstermiyor.
- Hazır bir fotoğraftaki yüz müşteri yorumu ya da gerçek bir kişi gibi gösteriliyor.
- Bir fotoğraf `<img>`'i width/height taşımıyor, kutusuna `object-fit: cover` ile oturmuyor ya
  da hero dışındaki bir fotoğraf `loading="lazy"` değil. Logo, favicon ve ikonlar bu kurala
  girmez.
- Yapışkan bir çubuğun altındaki içerik okunuyor.
- Bütün bölümler aynı zeminde ve ritimde, açılış ya da vitrin ekranında tam genişlikte bant
  yok; başlık, metin ve boşluk ölçeği hiyerarşi kurmuyor.
- Yeni yazılan bir brief'te (ilk tasarım ya da kullanıcının istediği yeni görünüm) palet şablonun
  grisi, mor-mavi ya da krem zemin ve serif başlık kalıbı (vurgu rengi ne olursa olsun) ya da
  `design-direction` çıktısından nedensiz sapıyor. Var olan bir ürünün renkleri kullanıcı
  istemeden değiştirilmez.
- Vurgu rengi her yerde (gezinme, avatar, sekme, rozet, düğme aynı renk) ya da hiçbir yerde;
  ekranın tek bir odak noktası yok.
- Hover, odak ve basma durumlarından biri eksik.
- Telefonda yatay kaydırma, taşan metin ya da 44 px'ten küçük dokunma hedefi var.
- Brief'teki imza detay ekranda yok.
- Bir ekran örnek verisiz boş açılıyor ya da "Test 1" gibi yer tutucu veri gösteriyor.
- Bir metin henüz çalışmayan bir özelliği vaat ediyor.
- Ana akışlardan biri (örneğin randevu al, sonra işletme tarafında gör) uçtan uca denenmedi ya
  da çalışmıyor.

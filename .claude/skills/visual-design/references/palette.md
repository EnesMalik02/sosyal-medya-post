<!-- GENERATED — kaynak: .komuta/harness/skills/visual-design/references/palette.md; elle düzenlemeyin -->

# Görsel tasarım: renk paleti

Şablonun paleti gri ve renksizdir; ürünün rengi değildir. Palet ürünün dünyasından gelir ve
brief'te nedeniyle yazılır.

1. **Kaynak.** Ürünün dünyasından iki üç somut malzeme, yer ya da nesne seç ve renkleri onlardan
   çıkar. Örnek: kuaför için çelik makas, siyah deri koltuk, pirinç ayna çerçevesi; fırın için
   kızarmış kabuk, un, tereyağı; muhasebe için mürekkep, kâğıt, damga. Brief'e kaynağı yaz.
2. **Yön.** `node .komuta/harness/bin/komuta-agents design-direction` bir yön, gerekiyorsa bir vurgu ton bandı çeker; o
   yönü ürünün malzemeleriyle somutlaştır. Yönlerin anlamı:
   - Koyu lüks: neredeyse siyah zemin, pirinç, bakır ya da gümüş gibi metal bir vurgu.
   - Tek vurgulu monokrom: gri tonlu yüzeyler, tek doygun vurgu rengi.
   - Mücevher tonları: koyu zümrüt, lacivert ya da bordo yüzeyler, açık metin.
   - Editoryal yüksek kontrast: kâğıt beyazı, mürekkep siyahı ve tek parlak renk.
   - Serin klinik: buz beyazı, çelik gri, nane ya da camgöbeği vurgu.
   - Canlı oyunbaz: koyu zemin üstünde iki tamamlayıcı doygun renk.
3. **Oran.** Yüzeyler ekranın çoğunu, ikincil ton yaklaşık %30'unu, vurgu en çok %10'unu kaplar.
   Vurgu yalnız ana eylemde, seçili durumda ve imza detayda kullanılır. Gezinmedeki seçili öğe,
   avatarlar, sekmeler, rozetler ve düğmeler aynı anda vurgu rengine boyanmaz; seçili gezinme
   öğesi ikincil tonla ya da ince bir işaretle gösterilir. Tam genişlikte bant ve büyük gradient
   yüzeyler ikincil tonla ya da koyu bir yüzeyle kurulur; vurgu kelimesi küçük bir alandır.
4. **Nötrler.** Nötr yüzeyli yönlerde zemin ve yüzey grileri markanın tonundan çok az taşır
   (chroma en çok 0.02); mücevher tonları gibi renkli yüzeyli yönlerde bu sınır yoktur.
   Saf gri ya da krem bir varsayılan değil, bilinçli bir seçimdir.
5. **Kaçın.** Mor-mavi gradient; vurgu rengi ne olursa olsun krem zemin, serif başlık ve
   yumuşak beyaz kart kalıbı; şablonun gri paletinin olduğu gibi kalması. Ürün bunlardan birini gerçekten
   gerektiriyorsa (örneğin kiremit rengi bir seramik atölyesi) nedenini brief'e yaz.
6. **Koyu tema.** Açık temanın tersi değildir: zemin saf siyah olmaz (L 0.14–0.20), vurgu biraz
   daha açık ve daha az doygundur, derinlik gölge yerine yüzeylerin açıklık farkıyla kurulur.
7. **Kontrast.** Her iki temada metin/zemin ve vurgu üstündeki metin en az 4.5:1, iri başlık en
   az 3:1.

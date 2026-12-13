# Keşif akışı

`decision: discovery` olduğunda çalışır. Ekip: `orchestrator` ve `product-analyst`.
Bütçe küçüktür; amaç teslimat ekibini doğru boyutlandıracak yanıtları almaktır.
Kod yazılmaz, story açılmaz.

1. `npm run team -- compose` keşif ekibini kurar ve `work/questions.md`'yi
   değerlendirmedeki açık sorulardan yazar.
2. product-analyst soruları talebe göre sadeleştirir, en çok on soru bırakır ve her
   sorunun neden gerektiğini (hangi boyutu belirlediğini) bir satırla ekler. Belirsizliği
   tahminle kapatmaz.
3. Orkestratör soruları kişiye sorar. Yanıtları kişinin kendi sözleriyle `work/request.md`
   sonuna "Yanıtlar" başlığıyla ekler; asıl talep metni değişmez.
4. `npm run team -- assess`, ardından `scope-assessment` ile gözden geçirme ve
   `npm run team -- assess --reviewed`.
5. Karar `compose` ise `npm run team -- rescale` teslimat ekibini kurar
   (`discovery-answered`). Hâlâ `discovery` ise 2. adıma dön; iki turdan sonra belirsizlik
   sürüyorsa kişiye kapsamı daraltmayı öner.

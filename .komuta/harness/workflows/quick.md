# Quick ceremony (S)

Ekip: orkestratör, tek developer; ürünün ekranı varsa ux-designer. Hesap, kişisel veri
veya ödeme varsa (security ≥ 2) reviewer da ekiptedir. Spec sahibi orkestratördür. Bu
boyutta amaç hızdır: tören adımlarını kısa tut, zamanı ürüne harca.

1. **Plan.** Orkestratör talebi tek story olarak yazar (`STORY-001`); yalnız gerçekten
   ayrı iki iş varsa ikinci story açar. Her story'de
   `## Spec` altında kabul kriterleri ve `files` listesi vardır. `draft → ready`. Arayüz
   varsa önce ux-designer `visual-design` ile `work/ux/design.md`'yi yazar (girdi:
   `work/request.md` ve `## Assumptions`); orkestratör özetini CONTEXT.md'ye yazar ve
   kullanıcıya söyler. İlk arayüz story'si brief'in temelidir (aşağıda **Tasarım temeli**).
2. **Uygula.** Developer story'yi `in-progress` yapar, önce testi yazar (`tdd`), sonra
   kodu; `## Dev notes`'u doldurur, `npm run check` temiz olunca `in-review`.
3. **Review.** Ekipte reviewer varsa `code-review` ve `security-review` ile o bakar. Onay:
   `done`. Değişiklik: `changes-requested`, developer 2. adıma döner. Reviewer yoksa
   developer aynı iki checklist'i kendi farkına uygular, bulduğunu düzeltir, `## Review`'a
   kısa sonucu yazar, `review-verdict: approved` yapar ve story'yi `done`'a taşır.
4. **Birleştir.** Orkestratör `komuta-agents merge` çalıştırır ve CONTEXT.md'yi günceller.
5. Bütün story'ler kapanınca `orchestration.md` **Bitiş**.

QA aşaması yoktur; developer testleri ve review riski karşılar.

**Tasarım temeli.** İlk arayüz story'sinin `files` listesinde `frontend/package.json`,
`package-lock.json`, `frontend/index.html`, `frontend/public/**`, `frontend/src/main.tsx`,
`frontend/src/app/**`, `frontend/src/styles/**` ve `frontend/src/components/**` vardır; yazı tiplerini,
token'ları, `components/ui` görünümünü, logo işaretini, favicon'u ve uygulama kabuğunu kurar.
Diğer arayüz story'leri `depends-on` ile bu story'yi bekler.

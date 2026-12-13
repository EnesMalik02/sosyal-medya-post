# Standard ceremony (M)

Ekip: orkestratör, product-analyst, developer'lar, reviewer, QA; tier ve puanlara göre
ek roller. Spec sahibi product-analyst'tir.

1. **Gereksinim.** product-analyst `work/prd.md`'yi yazar: kullanıcılar, akışlar, kabul
   ölçütleri. Belirsizlik varsa `work/questions.md`.
2. **Tasarım ve mimari.** PRD'den sonra ekipte ux-designer varsa `visual-design` ile
   `work/ux/design.md`'yi ve `work/ux/` akışlarını, architect varsa `work/architecture.md`'yi
   yazar. Orkestratör brief'in özetini CONTEXT.md'ye yazar ve kullanıcıya söyler.
   product-analyst story'leri bunlar bittikten sonra yazar.
3. **Story'ler.** product-analyst PRD'yi story'lere böler, her birinde `## Spec` ve
   `files`; `draft → ready`. Orkestratör story'leri developer örneklerine atar (`owner`).
4. **Uygula.** Developer `tdd` ile çalışır, `npm run check` temiz olunca `in-review`.
5. **Review.** Reviewer (ve `security-required` story'lerde `## Security` sahibi) bakar.
   Onay: `qa`. Değişiklik: `changes-requested`.
6. **QA.** QA kabul ölçütlerini uçtan uca dener, `## QA results`'ı yazar. Geçerse `done`,
   kalırsa `changes-requested`.
7. **Birleştir.** Orkestratör `done` story'yi birleştirir, CONTEXT.md'yi günceller.
8. Yarı yolda `rescale --check`; bitişte `orchestration.md` **Bitiş**.

İlk arayüz story'si tasarım temelidir; `files` listesi ve `depends-on` kuralı
`quick.md` **Tasarım temeli**'ndeki gibidir.

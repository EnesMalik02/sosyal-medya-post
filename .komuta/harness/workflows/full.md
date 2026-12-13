# Full ceremony (L, XL)

Ekip: standard ekibe ek olarak architect, planner, devops; puanlara göre data-engineer,
security-reviewer, ux-designer, tech-writer. Spec sahibi planner'dır.

1. **Gereksinim.** product-analyst `work/prd.md`'yi yazar.
2. **Mimari.** architect `work/architecture.md`'yi ve kararlarını `work/adr/` altına
   yazar; bounded context sınırları burada kesinleşir. ux-designer varsa `visual-design` ile
   `work/ux/design.md`'yi ve `work/ux/` akışlarını yazar; orkestratör özetini CONTEXT.md'ye
   yazar ve kullanıcıya söyler. İlk arayüz story'si tasarım temelidir (`quick.md`
   **Tasarım temeli**).
   XL'de `architecture-approval` kapısı: insan onaylamadan 3. adıma geçilmez.
3. **Plan.** planner story'leri bounded context'lere göre yazar, `depends-on` ile sıralar,
   `files` kümelerini paralel çalışacak şekilde ayırır; `draft → ready`. Orkestratör
   story'leri context'e uyan developer örneklerine atar.
4. **Uygula.** Developer'lar ayrık `files` kümeleriyle paralel çalışır; devops build ve
   dağıtım dosyalarını, data-engineer şema ve migration'ları sahiplenir.
5. **Review.** Reviewer ve `## Security` sahibi (ekipte varsa security-reviewer, yoksa
   reviewer). `security = 3` ise
   `security-signoff` kapısı: security-reviewer onayı olmadan story `qa`'ya geçmez.
6. **QA.** Standard ceremony'deki gibi.
7. **Belgeler.** tech-writer varsa kullanıcı ve operatör belgelerini günceller.
8. **Birleştir ve izle.** Orkestratör birleştirir; bütçe `warn-at` eşiğini geçtiğinde ve story'lerin
   yarısı bittiğinde `rescale --check`. Üretime dağıtım `production-deploy` kapısından geçer.

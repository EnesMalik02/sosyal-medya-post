---
name: definition-of-done
description: Use before moving a story to in-review, before approving it and before closing it. Lists what every story must show to count as done in this project.
---
<!-- GENERATED — kaynak: .komuta/harness/skills/definition-of-done/SKILL.md; elle düzenlemeyin -->

# Bitti tanımı

Bir story ancak aşağıdakilerin hepsi kanıtlıysa `done` olur. Kanıt, story'nin ilgili
bölümünde komut çıktısı veya dosya:satır olarak durur.

## Developer (`in-review`'a taşımadan önce)

- [ ] `## Spec`'teki her kabul kriteri bir testle karşılanıyor; testler önce yazıldı.
- [ ] Değişiklik yalnız story'nin `files` listesinde ve rolün yazma alanında.
- [ ] `npm run check` çıkış kodu 0 (tip, lint, biçim, kopya kod, testler, ekip kontrolleri).
- [ ] Şema değiştiyse yeni migration var; çalışmış migration değişmedi.
- [ ] API şekli değiştiyse önce `packages/contracts` değişti.
- [ ] UI varsa dört veri durumu, 375 px ve geniş ekran, açık ve koyu tema, 44 × 44 px
      dokunma alanı, erişilebilir adlar kontrol edildi.
- [ ] `## Dev notes`: ne değişti, neden, nasıl doğrulandı, bilinen sınırlar.
- [ ] Secret, token, bağlantı dizesi veya kişisel veri commit'te ve notlarda yok.

## Reviewer

- [ ] Fark kabul kriterleri ve `AGENTS.md` kurallarına göre okundu.
- [ ] Bulgular önem derecesiyle `## Review`'da; `review-verdict` kanıta dayanıyor.
- [ ] `security-required` ise `## Security` dolu ve `security-verdict` verildi.

## QA (standard ve full)

- [ ] Her kabul kriteri çalışan sistemde doğrulandı; sonuç `## QA results`'ta.

## Orkestratör (merge öncesi)

- [ ] Dal grubundaki her story `done`.
- [ ] `.komuta/CONTEXT.md` **Done** ve **Next** güncel; yeni kararlar gerekçesiyle yazılı.

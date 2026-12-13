import type { Localized } from "@/lib/i18n";
import type { FactLabels } from "./documents/facts";
import type { LegalSlug } from "./pages";

export interface LegalCopy {
  navLabel: string;
  backHome: string;
  loading: string;
  loadFailed: string;
  retry: string;
  draftTitle: string;
  draftBody: string;
  noteLabel: string;
  titles: Record<LegalSlug, string>;
  factLabels: FactLabels;
  missing: (label: string) => string;
}

export const legalCopy: Localized<LegalCopy> = {
  tr: {
    navLabel: "Yasal bilgiler",
    backHome: "Ana sayfa",
    loading: "Sayfa yükleniyor",
    loadFailed: "Sayfa yüklenemedi",
    retry: "Tekrar dene",
    draftTitle: "Taslak metin",
    draftBody:
      "Bu sayfa işletme bilgilerinden otomatik hazırlanmış bir taslaktır. Yayına almadan önce bir hukuk uzmanına kontrol ettirin. Bu metin mevzuata uygunluk güvencesi vermez.",
    noteLabel: "Taslak notu:",
    titles: {
      privacy: "KVKK Aydınlatma Metni",
      cookies: "Çerez Bilgilendirmesi",
      "distance-sales": "Mesafeli Satış Sözleşmesi",
      "pre-information": "Ön Bilgilendirme Formu",
      returns: "İade ve Cayma Koşulları",
    },
    factLabels: {
      business: "işletme adı",
      controller: "ticari unvan",
      address: "adres",
      phone: "telefon",
      email: "e-posta",
      taxOffice: "vergi dairesi",
      taxNumber: "vergi numarası",
      mersisNumber: "MERSIS numarası",
      website: "site adresi",
    },
    missing: (label) => `[${label} — yönetim panelinden ekleyin]`,
  },
  en: {
    navLabel: "Legal information",
    backHome: "Home",
    loading: "Loading the page",
    loadFailed: "We couldn't load this page",
    retry: "Try again",
    draftTitle: "Draft text",
    draftBody:
      "This page is a draft generated from the business details. Have a legal expert check it before relying on it. It does not guarantee compliance with any law.",
    noteLabel: "Drafting note:",
    titles: {
      privacy: "Privacy Notice",
      cookies: "Cookie Notice",
      "distance-sales": "Distance Sales Contract",
      "pre-information": "Pre-Information Form",
      returns: "Returns and Withdrawal",
    },
    factLabels: {
      business: "business name",
      controller: "registered company name",
      address: "address",
      phone: "phone",
      email: "e-mail",
      taxOffice: "tax office",
      taxNumber: "tax number",
      mersisNumber: "MERSIS number",
      website: "site address",
    },
    missing: (label) => `[${label} — add it in the admin panel]`,
  },
};

import type { SocialAccount } from "@/lib/contracts";
import type { Localized } from "@/lib/i18n";

type Week = readonly [string, string, string, string, string, string, string];

export interface BusinessCopy {
  days: Week;
  closed: string;
  hoursTitle: string;
  contactTitle: string;
  socialTitle: string;
  labels: { address: string; phone: string; email: string };
  social: Record<SocialAccount, string>;
  form: {
    loading: string;
    intro: string;
    contactSection: string;
    legalSection: string;
    legalHint: string;
    socialSection: string;
    socialHint: string;
    hoursSection: string;
    hoursHint: string;
    name: string;
    legalName: string;
    taxOffice: string;
    taxNumber: string;
    mersisNumber: string;
    hoursNote: string;
    opens: (day: string) => string;
    closes: (day: string) => string;
    save: string;
    saving: string;
    saved: string;
    invalid: string;
    tooLong: string;
    errors: Record<"email" | "phone" | "social" | "openingHours", string>;
  };
}

export const businessCopy: Localized<BusinessCopy> = {
  tr: {
    days: ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"],
    closed: "Kapalı",
    hoursTitle: "Çalışma saatleri",
    contactTitle: "İletişim",
    socialTitle: "Sosyal medya",
    labels: { address: "Adres", phone: "Telefon", email: "E-posta" },
    social: {
      instagram: "Instagram",
      facebook: "Facebook",
      x: "X",
      tiktok: "TikTok",
      youtube: "YouTube",
      linkedin: "LinkedIn",
    },
    form: {
      loading: "İşletme bilgileri yükleniyor",
      intro: "Sitede görünen iletişim bilgileri. Boş bıraktığınız alan sitede görünmez.",
      contactSection: "İşletme ve iletişim",
      legalSection: "Resmî bilgiler",
      legalHint:
        "Yasal sayfalardaki taslak metinlere eklenir (aydınlatma metni, satış sözleşmesi). Sitede başka yerde görünmez.",
      socialSection: "Sosyal medya hesapları",
      socialHint: "Hesabınızın tam adresini yazın, örneğin https://www.instagram.com/hesabiniz",
      hoursSection: "Çalışma saatleri",
      hoursHint: "Kapalı olduğunuz günlerde iki saati de boş bırakın.",
      name: "İşletme adı",
      legalName: "Ticari unvan",
      taxOffice: "Vergi dairesi",
      taxNumber: "Vergi numarası",
      mersisNumber: "MERSIS numarası",
      hoursNote: "Saatlerle ilgili not",
      opens: (day) => `${day} açılış saati`,
      closes: (day) => `${day} kapanış saati`,
      save: "Kaydet",
      saving: "Kaydediliyor…",
      saved: "Kaydedildi. Değişiklikler sitede görünüyor.",
      invalid: "Kaydedilemedi. İşaretli alanları düzeltin.",
      tooLong: "Bu alanı kısaltın.",
      errors: {
        email: "Geçerli bir e-posta adresi yazın.",
        phone: "Telefon numarasını rakamlarla yazın, örneğin +90 212 555 01 23.",
        social: "Adresi https:// ile başlayarak tam yazın.",
        openingHours: "Açılış ve kapanış saatini birlikte, SS:DD biçiminde yazın.",
      },
    },
  },
  en: {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    closed: "Closed",
    hoursTitle: "Opening hours",
    contactTitle: "Contact",
    socialTitle: "Social media",
    labels: { address: "Address", phone: "Phone", email: "E-mail" },
    social: {
      instagram: "Instagram",
      facebook: "Facebook",
      x: "X",
      tiktok: "TikTok",
      youtube: "YouTube",
      linkedin: "LinkedIn",
    },
    form: {
      loading: "Loading business details",
      intro: "Contact details shown on the site. A field you leave empty does not appear.",
      contactSection: "Business and contact",
      legalSection: "Official details",
      legalHint:
        "Used in the draft legal pages (privacy notice, sales contract). Not shown anywhere else.",
      socialSection: "Social media accounts",
      socialHint: "Write the full address, for example https://www.instagram.com/youraccount",
      hoursSection: "Opening hours",
      hoursHint: "Leave both times empty on days you are closed.",
      name: "Business name",
      legalName: "Registered company name",
      taxOffice: "Tax office",
      taxNumber: "Tax number",
      mersisNumber: "MERSIS number",
      hoursNote: "Note about opening hours",
      opens: (day) => `${day} opening time`,
      closes: (day) => `${day} closing time`,
      save: "Save",
      saving: "Saving…",
      saved: "Saved. The site shows the changes.",
      invalid: "Not saved. Fix the highlighted fields.",
      tooLong: "Shorten this field.",
      errors: {
        email: "Enter a valid e-mail address.",
        phone: "Write the phone number in digits, for example +44 20 7946 0958.",
        social: "Write the full address starting with https://.",
        openingHours: "Enter both opening and closing time as HH:MM.",
      },
    },
  },
};

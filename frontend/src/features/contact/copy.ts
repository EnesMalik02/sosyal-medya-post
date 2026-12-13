import type { ContactStatus } from "@/lib/contracts";
import type { Localized } from "@/lib/i18n";

export interface ContactCopy {
  form: {
    name: string;
    email: string;
    phone: string;
    reachHint: string;
    message: string;
    submit: string;
    sending: string;
    privacyBefore: string;
    privacyLink: string;
    privacyAfter: string;
    sentTitle: string;
    sentBody: string;
    sendAnother: string;
    errors: Record<"name" | "email" | "phone" | "message", string>;
  };
  inbox: {
    label: string;
    loading: string;
    statuses: Record<ContactStatus, string>;
    actions: Record<ContactStatus, string>;
    empty: { title: string; body: string };
    reply: string;
  };
}

export const contactCopy: Localized<ContactCopy> = {
  tr: {
    form: {
      name: "Adınız",
      email: "E-posta adresiniz",
      phone: "Telefon numaranız",
      reachHint: "Size dönülebilmesi için e-posta ya da telefondan en az birini yazın.",
      message: "Mesajınız",
      submit: "Mesajı gönder",
      sending: "Gönderiliyor…",
      privacyBefore: "Gönderdiğiniz bilgiler ",
      privacyLink: "Aydınlatma Metni",
      privacyAfter: "’nde açıklandığı şekilde işlenir.",
      sentTitle: "Teşekkürler, mesajınız alındı.",
      sentBody: "İşletme, bıraktığınız iletişim bilgisiyle size ulaşabilir.",
      sendAnother: "Yeni mesaj yaz",
      errors: {
        name: "Adınızı yazın (en az 2 karakter).",
        email: "Geçerli bir e-posta adresi ya da telefon numarası yazın.",
        phone: "Telefon numarasını rakamlarla yazın, örneğin 0532 555 18 07.",
        message: "Mesajınız 10 ile 2000 karakter arasında olmalı.",
      },
    },
    inbox: {
      label: "Gelen mesajlar",
      loading: "Mesajlar yükleniyor",
      statuses: { new: "Yeni", read: "Okundu" },
      actions: { new: "Okunmadı yap", read: "Okundu yap" },
      empty: {
        title: "Henüz mesaj yok",
        body: "Sitedeki iletişim formundan gelen mesajlar burada görünür.",
      },
      reply: "Yanıtla",
    },
  },
  en: {
    form: {
      name: "Your name",
      email: "Your e-mail address",
      phone: "Your phone number",
      reachHint: "Leave an e-mail address or a phone number so the business can reply.",
      message: "Your message",
      submit: "Send message",
      sending: "Sending…",
      privacyBefore: "The details you send are processed as described in the ",
      privacyLink: "privacy notice",
      privacyAfter: ".",
      sentTitle: "Thank you, your message has been received.",
      sentBody: "The business can reply using the contact details you left.",
      sendAnother: "Write another message",
      errors: {
        name: "Enter your name (at least 2 characters).",
        email: "Enter a valid e-mail address or a phone number.",
        phone: "Write the phone number in digits, for example +44 20 7946 0958.",
        message: "Write a message between 10 and 2000 characters.",
      },
    },
    inbox: {
      label: "Incoming messages",
      loading: "Loading messages",
      statuses: { new: "New", read: "Read" },
      actions: { new: "Mark as unread", read: "Mark as read" },
      empty: {
        title: "No messages yet",
        body: "Messages sent through the contact form on your site appear here.",
      },
      reply: "Reply",
    },
  },
};

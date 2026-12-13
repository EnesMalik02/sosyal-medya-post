import { EMPTY_BUSINESS_PROFILE, type BusinessSettings } from "@/lib/contracts";

export const emptySettings: BusinessSettings = { ...EMPTY_BUSINESS_PROFILE, updatedAt: null };

const weekday = { opens: "08:00", closes: "19:30" };

export const bakerySettings: BusinessSettings = {
  ...EMPTY_BUSINESS_PROFILE,
  name: "Defne Fırın & Kahve",
  legalName: "Defne Gıda Ticaret Ltd. Şti.",
  phone: "+90 216 555 01 27",
  email: "merhaba@defnefirin.com.tr",
  address: "Moda Caddesi No: 27, Kadıköy / İstanbul",
  taxOffice: "Kadıköy",
  taxNumber: "1234567890",
  social: { ...EMPTY_BUSINESS_PROFILE.social, instagram: "https://www.instagram.com/defnefirin" },
  openingHours: [
    weekday,
    weekday,
    weekday,
    weekday,
    weekday,
    { opens: "09:00", closes: "20:00" },
    { opens: "", closes: "" },
  ],
  hoursNote: "Resmî tatillerde 10:00'da açılır.",
  updatedAt: "2026-11-30T08:00:00.000Z",
};

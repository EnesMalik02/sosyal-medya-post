import { ApiError } from "./api-client";

export type Locale = "tr" | "en";
export type Localized<Copy> = Record<Locale, Copy>;

interface ProblemCopy {
  network: string;
  unavailable: string;
  invalid: string;
  signedOut: string;
  forbidden: string;
  conflict: string;
  tooMany: string;
  generic: string;
}

const problemCopy: Localized<ProblemCopy> = {
  tr: {
    network: "Siteye ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.",
    unavailable: "Site şu an yanıt veremiyor. Birazdan tekrar deneyin.",
    invalid: "Bazı bilgiler eksik ya da hatalı. İşaretli alanları kontrol edin.",
    signedOut: "Oturumunuz kapanmış. Lütfen yeniden giriş yapın.",
    forbidden: "Bu işlem için izniniz yok.",
    conflict: "Kayıt bu arada değişti. Sayfayı yenileyip tekrar deneyin.",
    tooMany: "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.",
    generic: "Bir şeyler ters gitti. Lütfen tekrar deneyin.",
  },
  en: {
    network: "We couldn't reach the site. Check your connection and try again.",
    unavailable: "The site can't answer right now. Please try again shortly.",
    invalid: "Some details are missing or wrong. Check the highlighted fields.",
    signedOut: "You have been signed out. Please sign in again.",
    forbidden: "You are not allowed to do this.",
    conflict: "This record changed meanwhile. Reload the page and try again.",
    tooMany: "Too many attempts. Please try again in a few minutes.",
    generic: "Something went wrong. Please try again.",
  },
};

const STATUS_COPY: Partial<Record<number, keyof ProblemCopy>> = {
  0: "network",
  400: "invalid",
  401: "signedOut",
  403: "forbidden",
  409: "conflict",
  429: "tooMany",
  503: "unavailable",
};

export function problemMessage(error: unknown, locale: Locale): string {
  const copy = problemCopy[locale];
  if (!(error instanceof ApiError)) return copy.generic;
  const key = STATUS_COPY[error.status];
  return key ? copy[key] : copy.generic;
}

export function problemStatus(error: unknown): number | undefined {
  return error instanceof ApiError ? error.status : undefined;
}

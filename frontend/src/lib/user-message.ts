import { ApiError } from "./api-client";

const NETWORK = "Siteye ulaşılamadı. Bağlantını kontrol edip tekrar dene.";
const SERVER = "Bir şeyler ters gitti. Birazdan tekrar dene.";

export function userMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return SERVER;
  if (error.status === 0) return NETWORK;
  return error.status >= 500 ? SERVER : error.message;
}

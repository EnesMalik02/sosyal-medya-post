import type { Request, Response } from "express";

export const ADMIN_SESSION_COOKIE = "admin_session";
const COOKIE_PATH = "/api/admin";

export function readSessionToken(request: Request): string | undefined {
  const header = request.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator > 0 && part.slice(0, separator).trim() === ADMIN_SESSION_COOKIE) {
      return part.slice(separator + 1).trim() || undefined;
    }
  }
  return undefined;
}

export function writeSessionCookie(
  response: Response,
  session: { token: string; expiresAt: Date },
  secure: boolean,
): void {
  response.cookie(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: COOKIE_PATH,
    expires: session.expiresAt,
  });
}

export function clearSessionCookie(response: Response, secure: boolean): void {
  response.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: COOKIE_PATH,
  });
}

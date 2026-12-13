import type { Request, Response } from "express";

export interface SessionCookie {
  read(request: Request): string | undefined;
  write(response: Response, session: { token: string; expiresAt: Date }, secure: boolean): void;
  clear(response: Response, secure: boolean): void;
}

export function sessionCookie(name: string, path: string): SessionCookie {
  return {
    read(request) {
      const header = request.get("cookie");
      if (!header) return undefined;
      for (const part of header.split(";")) {
        const separator = part.indexOf("=");
        if (separator > 0 && part.slice(0, separator).trim() === name) {
          return part.slice(separator + 1).trim() || undefined;
        }
      }
      return undefined;
    },
    write(response, session, secure) {
      response.cookie(name, session.token, {
        httpOnly: true,
        sameSite: "strict",
        secure,
        path,
        expires: session.expiresAt,
      });
    },
    clear(response, secure) {
      response.clearCookie(name, { httpOnly: true, sameSite: "strict", secure, path });
    },
  };
}

import { sessionCookie } from "../../http/session-cookie.ts";

export const ADMIN_SESSION_COOKIE = "admin_session";

const adminCookie = sessionCookie(ADMIN_SESSION_COOKIE, "/api/admin");

export const readSessionToken = adminCookie.read;
export const writeSessionCookie = adminCookie.write;
export const clearSessionCookie = adminCookie.clear;

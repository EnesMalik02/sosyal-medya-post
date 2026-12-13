import express, { type Request, type RequestHandler, type Router } from "express";
import { adminSetupSchema, adminSignInSchema } from "@app/contracts";
import { parse } from "../../http/validation.ts";
import {
  clearSessionCookie,
  readSessionToken,
  writeSessionCookie,
} from "./admin-session-cookie.ts";
import type { AdminService, AdminViewer } from "./admin.service.ts";

export const PREVIEW_OWNER_HEADER = "x-komuta-preview-owner";

export interface AdminRouteOptions {
  secureCookies: boolean;
  limiter: RequestHandler;
}

export function adminRoutes(service: AdminService, options: AdminRouteOptions): Router {
  const router = express.Router();
  router.get("/session", async (request, response) => {
    response.json(await service.session(readSessionToken(request), viewer(request)));
  });
  router.post("/setup", options.limiter, async (request, response) => {
    const issued = await service.setUp(parse(adminSetupSchema, request.body), viewer(request));
    writeSessionCookie(response, issued, options.secureCookies);
    response.status(201).json(issued.session);
  });
  router.post("/sign-in", options.limiter, async (request, response) => {
    const issued = await service.signIn(parse(adminSignInSchema, request.body));
    writeSessionCookie(response, issued, options.secureCookies);
    response.json(issued.session);
  });
  router.post("/sign-out", async (request, response) => {
    await service.signOut(readSessionToken(request));
    clearSessionCookie(response, options.secureCookies);
    response.json(await service.session(undefined, viewer(request)));
  });
  return router;
}

function viewer(request: Request): AdminViewer {
  return { owner: request.get(PREVIEW_OWNER_HEADER) === "1" };
}

export function requireAdmin(service: AdminService): RequestHandler {
  return async (request, _response, next) => {
    await service.requireAdmin(readSessionToken(request));
    next();
  };
}

import express, { type Request, type RequestHandler, type Router } from "express";
import { registerMemberSchema, signInMemberSchema } from "@app/contracts";
import { parse } from "../../http/validation.ts";
import { sessionCookie } from "../../http/session-cookie.ts";
import type { MembersService } from "./members.service.ts";

export const memberCookie = sessionCookie("member_session", "/api");

export interface MemberRouteOptions {
  secureCookies: boolean;
  limiter: RequestHandler;
}

export function membersRoutes(service: MembersService, options: MemberRouteOptions): Router {
  const router = express.Router();
  router.get("/session", async (request, response) => {
    const member = await service.authenticate(memberCookie.read(request));
    response.json({ member: member ?? null });
  });
  router.post("/register", options.limiter, async (request, response) => {
    const issued = await service.register(parse(registerMemberSchema, request.body));
    memberCookie.write(response, issued, options.secureCookies);
    response.status(201).json({ member: issued.member });
  });
  router.post("/sign-in", options.limiter, async (request, response) => {
    const issued = await service.signIn(parse(signInMemberSchema, request.body));
    memberCookie.write(response, issued, options.secureCookies);
    response.json({ member: issued.member });
  });
  router.post("/sign-out", async (request, response) => {
    await service.signOut(memberCookie.read(request));
    memberCookie.clear(response, options.secureCookies);
    response.json({ member: null });
  });
  return router;
}

export function currentMember(service: MembersService, request: Request) {
  return service.requireMember(memberCookie.read(request));
}

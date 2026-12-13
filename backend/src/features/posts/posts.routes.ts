import express, { type RequestHandler, type Router } from "express";
import { createPostSchema, postIdSchema } from "@app/contracts";
import { parse } from "../../http/validation.ts";
import { currentMember } from "../members/members.routes.ts";
import type { MembersService } from "../members/members.service.ts";
import type { PostsService } from "./posts.service.ts";

export function postsAdminRoutes(service: PostsService): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.list());
  });
  return router;
}

export function postsRoutes(
  service: PostsService,
  members: MembersService,
  writeLimiter: RequestHandler,
): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.list());
  });
  router.post("/", writeLimiter, async (request, response) => {
    const member = await currentMember(members, request);
    const input = parse(createPostSchema, request.body);
    response.status(201).json(await service.create(member, input));
  });
  router.delete("/:id", async (request, response) => {
    const member = await currentMember(members, request);
    await service.delete(member, parse(postIdSchema, request.params.id));
    response.status(204).end();
  });
  return router;
}

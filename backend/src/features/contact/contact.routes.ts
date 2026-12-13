import express, { type RequestHandler, type Router } from "express";
import {
  contactMessageIdSchema,
  contactStatusChangeSchema,
  createContactMessageSchema,
} from "@app/contracts";
import { parse } from "../../http/validation.ts";
import type { ContactService } from "./contact.service.ts";

export function contactRoutes(service: ContactService, limiter: RequestHandler): Router {
  const router = express.Router();
  router.post("/", limiter, async (request, response) => {
    await service.submit(parse(createContactMessageSchema, request.body));
    response.status(202).json({ received: true });
  });
  return router;
}

export function contactAdminRoutes(service: ContactService): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.list());
  });
  router.patch("/:id", async (request, response) => {
    const id = parse(contactMessageIdSchema, request.params.id);
    const { status } = parse(contactStatusChangeSchema, request.body);
    response.json(await service.changeStatus(id, status));
  });
  return router;
}

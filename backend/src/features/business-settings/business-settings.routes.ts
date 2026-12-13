import express, { type Router } from "express";
import { businessProfileSchema } from "@app/contracts";
import { parse } from "../../http/validation.ts";
import type { BusinessSettingsService } from "./business-settings.service.ts";

export function businessSettingsRoutes(service: BusinessSettingsService): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.get());
  });
  return router;
}

export function businessSettingsAdminRoutes(service: BusinessSettingsService): Router {
  const router = express.Router();
  router.put("/", async (request, response) => {
    response.json(await service.update(parse(businessProfileSchema, request.body)));
  });
  return router;
}

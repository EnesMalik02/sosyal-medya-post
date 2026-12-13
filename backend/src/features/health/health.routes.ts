import express, { type Router } from "express";
import type { HealthService } from "./health.service.ts";

export function healthRoutes(service: HealthService): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.check());
  });
  return router;
}

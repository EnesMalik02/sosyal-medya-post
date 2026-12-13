import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import type { Logger } from "../lib/logger.ts";

declare module "express-serve-static-core" {
  interface Locals {
    requestId: string;
  }
}

const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

export function requestContext(logger: Logger): RequestHandler {
  return (request, response, next) => {
    const incoming = request.get("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    const started = performance.now();
    response.locals.requestId = requestId;
    response.set({ "X-Request-Id": requestId, "Cache-Control": "no-store" });
    response.on("finish", () => {
      logger.debug("Request completed.", {
        requestId,
        method: request.method,
        path: request.baseUrl + request.path,
        status: response.statusCode,
        durationMs: Math.round(performance.now() - started),
      });
    });
    next();
  };
}

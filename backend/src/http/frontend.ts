import path from "node:path";
import express, { type RequestHandler, type Router } from "express";

const ASSETS_PATH = "/assets";
const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
const PAGE_CACHE = "no-cache";

function isReserved(requestPath: string): boolean {
  return [ASSETS_PATH, "/api"].some(
    (prefix) => requestPath === prefix || requestPath.startsWith(`${prefix}/`),
  );
}

function pageFallback(indexFile: string): RequestHandler {
  return (request, response, next) => {
    const isRead = request.method === "GET" || request.method === "HEAD";
    if (!isRead || isReserved(request.path)) {
      next();
      return;
    }
    response.set("Cache-Control", PAGE_CACHE);
    response.sendFile(indexFile, (error) => {
      if (error) next(error);
    });
  };
}

export function frontendRoutes(directory: string): Router {
  const router = express.Router();
  router.use(
    ASSETS_PATH,
    express.static(path.join(directory, "assets"), {
      index: false,
      setHeaders: (response) => response.set("Cache-Control", IMMUTABLE_CACHE),
    }),
  );
  router.use(
    express.static(directory, {
      index: false,
      setHeaders: (response) => response.set("Cache-Control", PAGE_CACHE),
    }),
  );
  router.use(pageFallback(path.join(directory, "index.html")));
  return router;
}

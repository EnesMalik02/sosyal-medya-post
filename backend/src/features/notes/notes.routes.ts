import express, { type Router } from "express";
import { createNoteSchema, noteIdSchema } from "@app/contracts";
import { parse } from "../../http/validation.ts";
import type { NotesService } from "./notes.service.ts";

export function notesRoutes(service: NotesService): Router {
  const router = express.Router();
  router.get("/", async (_request, response) => {
    response.json(await service.list());
  });
  router.post("/", async (request, response) => {
    const input = parse(createNoteSchema, request.body);
    response.status(201).json(await service.create(input));
  });
  router.delete("/:id", async (request, response) => {
    await service.delete(parse(noteIdSchema, request.params.id));
    response.status(204).end();
  });
  return router;
}

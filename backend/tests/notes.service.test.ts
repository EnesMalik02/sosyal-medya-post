import assert from "node:assert/strict";
import { test } from "node:test";
import { NotesService } from "../src/features/notes/notes.service.ts";
import { NotFoundError } from "../src/lib/errors.ts";
import { InMemoryNotesRepository } from "./support/in-memory-notes-repository.ts";

test("lists the newest notes first", async () => {
  const service = new NotesService(new InMemoryNotesRepository());
  await service.create({ text: "First" });
  await service.create({ text: "Second" });
  assert.deepEqual(
    (await service.list()).map((note) => note.text),
    ["Second", "First"],
  );
});

test("deleting a missing note is a not-found error", async () => {
  const service = new NotesService(new InMemoryNotesRepository());
  await assert.rejects(service.delete("10000000-0000-4000-8000-000000000001"), NotFoundError);
});

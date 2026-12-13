import { NOTE_LIST_LIMIT, type CreateNoteInput, type Note } from "@app/contracts";
import { NotFoundError } from "../../lib/errors.ts";
import type { NotesRepository } from "./notes.repository.ts";

export class NotesService {
  readonly #repository: NotesRepository;

  constructor(repository: NotesRepository) {
    this.#repository = repository;
  }

  list(): Promise<Note[]> {
    return this.#repository.list(NOTE_LIST_LIMIT);
  }

  create(input: CreateNoteInput): Promise<Note> {
    return this.#repository.create(input.text);
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.#repository.delete(id);
    if (!deleted) throw new NotFoundError("Note not found.");
  }
}

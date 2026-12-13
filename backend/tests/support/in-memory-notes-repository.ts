import { randomUUID } from "node:crypto";
import type { Note } from "@app/contracts";
import type { NotesRepository } from "../../src/features/notes/notes.repository.ts";

export class InMemoryNotesRepository implements NotesRepository {
  readonly notes: Note[] = [];

  list(limit: number): Promise<Note[]> {
    return Promise.resolve(this.notes.slice(0, limit));
  }

  create(text: string): Promise<Note> {
    const note = { id: randomUUID(), text, createdAt: new Date().toISOString() };
    this.notes.unshift(note);
    return Promise.resolve(note);
  }

  delete(id: string): Promise<boolean> {
    const index = this.notes.findIndex((note) => note.id === id);
    if (index >= 0) this.notes.splice(index, 1);
    return Promise.resolve(index >= 0);
  }
}

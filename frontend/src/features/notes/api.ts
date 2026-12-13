import { apiDelete, apiRequest, jsonBody } from "@/lib/api-client";
import {
  createNoteSchema,
  noteListSchema,
  noteSchema,
  type CreateNoteInput,
  type Note,
} from "@/lib/contracts";

export { NOTE_TEXT_MAX_LENGTH, type Note } from "@/lib/contracts";

export function listNotes(): Promise<Note[]> {
  return apiRequest("/notes", noteListSchema);
}

export function createNote(input: CreateNoteInput): Promise<Note> {
  return apiRequest("/notes", noteSchema, jsonBody("POST", createNoteSchema.parse(input)));
}

export function deleteNote(id: string): Promise<void> {
  return apiDelete(`/notes/${encodeURIComponent(id)}`);
}

import { z } from "zod";

export const NOTE_TEXT_MAX_LENGTH = 500;
export const NOTE_LIST_LIMIT = 100;

const noteTextError = { error: `Enter a note between 1 and ${NOTE_TEXT_MAX_LENGTH} characters.` };

export const noteIdSchema = z.uuid({ error: "Invalid note identifier." });

export const createNoteSchema = z.object({
  text: z
    .string(noteTextError)
    .trim()
    .min(1, noteTextError)
    .max(NOTE_TEXT_MAX_LENGTH, noteTextError),
});

export const noteSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const noteListSchema = z.array(noteSchema);

export type Note = z.infer<typeof noteSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;

import { z } from "zod";
import { memberSchema } from "./members.ts";

export const POST_TEXT_MAX_LENGTH = 280;
export const POST_LIST_LIMIT = 100;

const postTextError = { error: `Yazın 1 ile ${POST_TEXT_MAX_LENGTH} karakter arasında olmalı.` };

export const postIdSchema = z.uuid({ error: "Geçersiz yazı kimliği." });

export const createPostSchema = z.object({
  text: z
    .string(postTextError)
    .trim()
    .min(1, postTextError)
    .max(POST_TEXT_MAX_LENGTH, postTextError),
});

export const postSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  author: memberSchema,
});

export const postListSchema = z.array(postSchema);

export type Post = z.infer<typeof postSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;

import type { z } from "zod";
import { badRequest } from "./problem.ts";

export function parse<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const errors = result.error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
  throw badRequest(errors[0]?.message ?? "The request is invalid.", errors);
}

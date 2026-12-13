import { z } from "zod";

export const healthSchema = z.object({
  status: z.literal("ready"),
  message: z.string(),
});

export type Health = z.infer<typeof healthSchema>;

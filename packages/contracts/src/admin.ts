import { z } from "zod";
import { emailAddressSchema } from "./fields.ts";

export const ADMIN_PASSWORD_MIN_LENGTH = 10;
export const ADMIN_PASSWORD_MAX_LENGTH = 128;

export const ADMIN_SESSION_STATUSES = [
  "setup-unavailable",
  "setup-required",
  "signed-out",
  "signed-in",
] as const;

const passwordError = {
  error: `Use a password of ${ADMIN_PASSWORD_MIN_LENGTH} to ${ADMIN_PASSWORD_MAX_LENGTH} characters.`,
};
const signInPasswordError = { error: "Enter your password." };

export const adminSessionSchema = z.object({
  status: z.enum(ADMIN_SESSION_STATUSES),
  email: z.string().optional(),
});

export const adminSignInSchema = z.object({
  email: emailAddressSchema,
  password: z
    .string(signInPasswordError)
    .min(1, signInPasswordError)
    .max(ADMIN_PASSWORD_MAX_LENGTH, signInPasswordError),
});

export const adminSetupSchema = z.object({
  email: emailAddressSchema,
  password: z
    .string(passwordError)
    .min(ADMIN_PASSWORD_MIN_LENGTH, passwordError)
    .max(ADMIN_PASSWORD_MAX_LENGTH, passwordError),
});

export type AdminSession = z.infer<typeof adminSessionSchema>;
export type AdminSessionStatus = AdminSession["status"];
export type AdminSignInInput = z.infer<typeof adminSignInSchema>;
export type AdminSetupInput = z.infer<typeof adminSetupSchema>;

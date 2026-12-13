import { z } from "zod";

export const MEMBER_USERNAME_MIN_LENGTH = 3;
export const MEMBER_USERNAME_MAX_LENGTH = 20;
export const MEMBER_PASSWORD_MIN_LENGTH = 8;
export const MEMBER_PASSWORD_MAX_LENGTH = 128;

const usernameError = {
  error: `Kullanıcı adı ${MEMBER_USERNAME_MIN_LENGTH}-${MEMBER_USERNAME_MAX_LENGTH} karakter olmalı; yalnızca harf (a-z), rakam ve alt çizgi kullan.`,
};
const passwordError = {
  error: `Şifre ${MEMBER_PASSWORD_MIN_LENGTH}-${MEMBER_PASSWORD_MAX_LENGTH} karakter arasında olmalı.`,
};
const signInUsernameError = { error: "Kullanıcı adını yaz." };
const signInPasswordError = { error: "Şifreni yaz." };

export const memberUsernameSchema = z
  .string(usernameError)
  .trim()
  .toLowerCase()
  .regex(
    new RegExp(`^[a-z0-9_]{${MEMBER_USERNAME_MIN_LENGTH},${MEMBER_USERNAME_MAX_LENGTH}}$`),
    usernameError,
  );

export const memberSchema = z.object({
  id: z.uuid(),
  username: z.string(),
});

export const memberSessionSchema = z.object({
  member: memberSchema.nullable(),
});

export const registerMemberSchema = z.object({
  username: memberUsernameSchema,
  password: z
    .string(passwordError)
    .min(MEMBER_PASSWORD_MIN_LENGTH, passwordError)
    .max(MEMBER_PASSWORD_MAX_LENGTH, passwordError),
});

export const signInMemberSchema = z.object({
  username: z
    .string(signInUsernameError)
    .trim()
    .toLowerCase()
    .min(1, signInUsernameError)
    .max(MEMBER_USERNAME_MAX_LENGTH, signInUsernameError),
  password: z
    .string(signInPasswordError)
    .min(1, signInPasswordError)
    .max(MEMBER_PASSWORD_MAX_LENGTH, signInPasswordError),
});

export type Member = z.infer<typeof memberSchema>;
export type MemberSession = z.infer<typeof memberSessionSchema>;
export type RegisterMemberInput = z.infer<typeof registerMemberSchema>;
export type SignInMemberInput = z.infer<typeof signInMemberSchema>;

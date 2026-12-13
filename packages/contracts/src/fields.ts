import { z } from "zod";

export const PHONE_PATTERN = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;

const EMAIL_ERROR = "Enter a valid e-mail address.";
const PHONE_ERROR = "Enter a phone number with digits, spaces or a leading +.";
const URL_ERROR = "Enter a full https:// address.";

export function optionalText(max: number, error: string) {
  return z.string({ error }).trim().max(max, { error }).default("");
}

function optionalFormatted(format: z.ZodType<string, string>, max: number, error: string) {
  return z
    .string({ error })
    .trim()
    .max(max, { error })
    .pipe(z.union([z.literal(""), format]))
    .default("");
}

export const emailAddressSchema = z
  .string({ error: EMAIL_ERROR })
  .trim()
  .toLowerCase()
  .max(254, { error: EMAIL_ERROR })
  .pipe(z.email({ error: EMAIL_ERROR }));

export const optionalEmail = optionalFormatted(z.email({ error: EMAIL_ERROR }), 254, EMAIL_ERROR);

export const optionalPhone = optionalFormatted(
  z.string().regex(PHONE_PATTERN, { error: PHONE_ERROR }),
  40,
  PHONE_ERROR,
);

export const optionalHttpsUrl = optionalFormatted(
  z.url({ protocol: /^https$/, error: URL_ERROR }),
  300,
  URL_ERROR,
);

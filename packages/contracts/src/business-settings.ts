import { z } from "zod";
import { optionalEmail, optionalHttpsUrl, optionalPhone, optionalText } from "./fields.ts";

export const DAYS_IN_WEEK = 7;
export const SOCIAL_ACCOUNTS = [
  "instagram",
  "facebook",
  "x",
  "tiktok",
  "youtube",
  "linkedin",
] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeError = { error: "Enter times as HH:MM." };
const time = z
  .union([z.literal(""), z.string().regex(TIME_PATTERN, timeError)], timeError)
  .default("");

export const openingDaySchema = z
  .object({ opens: time, closes: time })
  .refine((day) => (day.opens === "") === (day.closes === ""), {
    error: "Enter both an opening and a closing time, or leave both empty.",
    path: ["closes"],
  });

export const socialAccountsSchema = z.object({
  instagram: optionalHttpsUrl,
  facebook: optionalHttpsUrl,
  x: optionalHttpsUrl,
  tiktok: optionalHttpsUrl,
  youtube: optionalHttpsUrl,
  linkedin: optionalHttpsUrl,
});

function emptyWeek(): OpeningDay[] {
  return Array.from({ length: DAYS_IN_WEEK }, () => ({ opens: "", closes: "" }));
}

export const businessProfileSchema = z.object({
  name: optionalText(120, "Keep the business name under 120 characters."),
  legalName: optionalText(200, "Keep the legal name under 200 characters."),
  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText(300, "Keep the address under 300 characters."),
  taxOffice: optionalText(100, "Keep the tax office under 100 characters."),
  taxNumber: optionalText(20, "Keep the tax number under 20 characters."),
  mersisNumber: optionalText(20, "Keep the MERSIS number under 20 characters."),
  social: socialAccountsSchema.prefault({}),
  openingHours: z
    .array(openingDaySchema)
    .length(DAYS_IN_WEEK, { error: "Give opening hours for all seven days." })
    .default(emptyWeek),
  hoursNote: optionalText(200, "Keep the opening hours note under 200 characters."),
});

export const businessSettingsSchema = businessProfileSchema.extend({
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});

export type OpeningDay = z.infer<typeof openingDaySchema>;
export type SocialAccount = (typeof SOCIAL_ACCOUNTS)[number];
export type SocialAccounts = z.infer<typeof socialAccountsSchema>;
export type BusinessProfile = z.infer<typeof businessProfileSchema>;
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;

export const EMPTY_BUSINESS_PROFILE: BusinessProfile = businessProfileSchema.parse({});

export function hasOpeningHours(profile: Pick<BusinessProfile, "openingHours">): boolean {
  return profile.openingHours.some((day) => day.opens !== "");
}

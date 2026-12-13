import { apiRequest, jsonBody } from "@/lib/api-client";
import {
  businessProfileSchema,
  businessSettingsSchema,
  type BusinessProfile,
  type BusinessSettings,
} from "@/lib/contracts";

export type { BusinessProfile, BusinessSettings } from "@/lib/contracts";

export function getBusinessSettings(): Promise<BusinessSettings> {
  return apiRequest("/settings", businessSettingsSchema);
}

export function saveBusinessSettings(profile: BusinessProfile): Promise<BusinessSettings> {
  return apiRequest(
    "/admin/settings",
    businessSettingsSchema,
    jsonBody("PUT", businessProfileSchema.parse(profile)),
  );
}

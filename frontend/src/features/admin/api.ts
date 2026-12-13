import { apiRequest, jsonBody } from "@/lib/api-client";
import {
  adminSessionSchema,
  adminSetupSchema,
  adminSignInSchema,
  type AdminSession,
  type AdminSetupInput,
  type AdminSignInInput,
} from "@/lib/contracts";

export type { AdminSession } from "@/lib/contracts";

export function getAdminSession(): Promise<AdminSession> {
  return apiRequest("/admin/session", adminSessionSchema);
}

export function setUpAdmin(input: AdminSetupInput): Promise<AdminSession> {
  return apiRequest(
    "/admin/setup",
    adminSessionSchema,
    jsonBody("POST", adminSetupSchema.parse(input)),
  );
}

export function signInAdmin(input: AdminSignInInput): Promise<AdminSession> {
  return apiRequest(
    "/admin/sign-in",
    adminSessionSchema,
    jsonBody("POST", adminSignInSchema.parse(input)),
  );
}

export function signOutAdmin(): Promise<AdminSession> {
  return apiRequest("/admin/sign-out", adminSessionSchema, jsonBody("POST", {}));
}

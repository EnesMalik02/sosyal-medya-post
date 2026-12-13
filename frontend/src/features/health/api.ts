import { healthSchema, type Health } from "@/lib/contracts";
import { apiRequest } from "@/lib/api-client";

export function getHealth(): Promise<Health> {
  return apiRequest("/health", healthSchema);
}

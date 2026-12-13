import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { healthSchema } from "@/lib/contracts";

export type PreviewStatus = "pending" | "ready" | "error";

const RECHECK_AFTER_ERROR_MS = 5000;

export function usePreviewStatus(): PreviewStatus {
  const { status } = useQuery({
    queryKey: ["health"],
    queryFn: () => apiRequest("/health", healthSchema),
    refetchInterval: (query) => (query.state.error ? RECHECK_AFTER_ERROR_MS : false),
  });
  return status === "success" ? "ready" : status;
}

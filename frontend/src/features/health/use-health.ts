import { useQuery } from "@tanstack/react-query";
import { getHealth } from "./api";

const RETRY_INTERVAL_MS = 5000;

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    refetchInterval: (query) => (query.state.status === "error" ? RETRY_INTERVAL_MS : false),
  });
}

import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { useHealth } from "../use-health";

export function ConnectionBadge({ health }: { health: ReturnType<typeof useHealth> }) {
  if (health.isPending) {
    return (
      <Badge variant="outline">
        <LoaderCircle className="animate-spin" aria-hidden />
        Checking connection
      </Badge>
    );
  }
  if (health.isError) {
    return (
      <Badge variant="destructive">
        <CircleAlert aria-hidden />
        Database unavailable
      </Badge>
    );
  }
  return (
    <Badge variant="success">
      <CircleCheck aria-hidden />
      PostgreSQL connected
    </Badge>
  );
}

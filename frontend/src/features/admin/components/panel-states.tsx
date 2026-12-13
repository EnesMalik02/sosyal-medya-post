import { Inbox, RotateCw, TriangleAlert, type LucideIcon } from "lucide-react";
import { site } from "@/app/site";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { problemMessage, problemStatus } from "@/lib/i18n";
import { adminCopy } from "../copy";
import { useRecheckAdminSession } from "../hooks";

const PLACEHOLDER_ROWS = ["first", "second", "third"];

export function PanelLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-5 py-4">
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function PanelEmpty({
  title,
  body,
  icon: Icon = Inbox,
}: {
  title: string;
  body: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
        <Icon aria-hidden />
      </span>
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export function PanelError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const copy = adminCopy[site.locale];
  const recheckSession = useRecheckAdminSession();
  const signedOut = problemStatus(error) === 401;
  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertTitle>{copy.loadFailed}</AlertTitle>
      <AlertDescription>{problemMessage(error, site.locale)}</AlertDescription>
      <AlertAction>
        <Button
          variant="outline"
          size="sm"
          onClick={() => (signedOut ? void recheckSession() : onRetry())}
        >
          <RotateCw aria-hidden />
          {signedOut ? copy.signInAgain : copy.retry}
        </Button>
      </AlertAction>
    </Alert>
  );
}

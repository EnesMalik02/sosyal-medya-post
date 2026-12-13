import { Lightbulb, RotateCw, TriangleAlert } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ROWS = ["first", "second", "third"];

export function NotesLoading() {
  return (
    <div role="status" aria-label="Loading notes" className="space-y-4 py-4">
      {PLACEHOLDER_ROWS.map((row) => (
        <div key={row} className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      ))}
    </div>
  );
}

export function NotesEmpty() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
        <Lightbulb aria-hidden />
      </span>
      <div className="space-y-1">
        <p className="font-medium">No notes yet</p>
        <p className="text-sm text-muted-foreground">Your ideas will appear here.</p>
      </div>
    </div>
  );
}

export function NotesError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertTitle>We couldn’t load your notes</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden />
          Try again
        </Button>
      </AlertAction>
    </Alert>
  );
}

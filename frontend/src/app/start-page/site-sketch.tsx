import { CircleCheck, LoaderCircle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StartCopy } from "./copy";
import type { PreviewStatus } from "./use-preview-status";

const SKETCH_CARDS = ["first", "second", "third"] as const;

function StatusIcon({ status }: { status: PreviewStatus }) {
  if (status === "ready") return <CircleCheck className="size-4 text-success" aria-hidden />;
  return <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden />;
}

function SketchWindow({ name, status }: { name: string; status: PreviewStatus }) {
  const building = status !== "ready" && "motion-safe:animate-pulse";
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card shadow-xl">
      <div className="flex items-center gap-1.5 border-b px-4 py-3">
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="ml-3 min-w-0 flex-1 truncate rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">
          {name}
        </span>
      </div>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <span className="h-3 w-20 rounded-full bg-foreground/80" />
          <span className="flex gap-2">
            <span className="h-2 w-8 rounded-full bg-muted" />
            <span className="h-2 w-8 rounded-full bg-muted" />
            <span className="h-2 w-8 rounded-full bg-muted" />
          </span>
        </div>
        <div className="space-y-3 rounded-xl bg-linear-to-br from-primary to-primary/70 p-5 dark:opacity-80">
          <span className="block h-3.5 w-3/4 rounded-full bg-primary-foreground/80" />
          <span
            className={cn("block h-3.5 w-1/2 rounded-full bg-primary-foreground/60", building)}
          />
          <span className="mt-4 block h-7 w-24 rounded-full bg-primary-foreground" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {SKETCH_CARDS.map((card, index) => (
            <div
              key={card}
              className={cn(
                "space-y-2 rounded-lg border p-2 transition duration-500 ease-standard starting:translate-y-2 starting:opacity-0",
                index === 1 && "delay-100",
                index === 2 && "delay-200",
              )}
            >
              <span className={cn("block aspect-4/3 rounded-md bg-muted", building)} />
              <span className="block h-2 w-4/5 rounded-full bg-muted" />
              <span className="block h-2 w-1/2 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SiteSketch({
  name,
  status,
  copy,
}: {
  name: string;
  status: PreviewStatus;
  copy: StartCopy;
}) {
  return (
    <div className="relative isolate mx-auto w-full max-w-xl pb-6 transition duration-500 ease-standard lg:delay-150 starting:translate-y-4 starting:opacity-0">
      <div
        aria-hidden
        className="absolute -inset-x-3 -inset-y-8 -z-10 rounded-4xl bg-linear-to-br from-muted via-background to-muted sm:-inset-x-6"
      />
      <div aria-hidden>
        <SketchWindow name={name} status={status} />
        <span className="absolute -top-4 -right-3 grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg sm:-right-5">
          <Sparkles className="size-5" />
        </span>
      </div>
      <p
        role="status"
        className="absolute bottom-0 left-4 flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium shadow-lg sm:-left-5"
      >
        <StatusIcon status={status} />
        {copy.status[status]}
      </p>
    </div>
  );
}

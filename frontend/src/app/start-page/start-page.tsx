import { Sprout } from "lucide-react";
import { useEffect } from "react";
import { site } from "@/app/site";
import { Eyebrow } from "@/components/typography/eyebrow";
import { cn } from "@/lib/utils";
import { startCopy, startLocale, type StartCopy } from "./copy";
import { SiteSketch } from "./site-sketch";
import { usePreviewStatus } from "./use-preview-status";

const CONTAINER = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const RISE =
  "transition duration-500 ease-standard motion-safe:starting:translate-y-3 starting:opacity-0";

function NextSteps({ copy }: { copy: StartCopy }) {
  return (
    <section aria-labelledby="start-steps-title" className="border-y bg-muted/60">
      <div className={cn(CONTAINER, "py-12 sm:py-16")}>
        <h2 id="start-steps-title" className="text-2xl font-semibold tracking-tight">
          {copy.stepsTitle}
        </h2>
        <ol className="mt-8 grid gap-4 sm:gap-6 lg:grid-cols-3 lg:gap-8">
          {copy.steps.map((step, index) => (
            <li key={step.title} className="flex gap-4 rounded-2xl border bg-card p-5 shadow-sm">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground"
              >
                {index + 1}
              </span>
              <div className="space-y-1.5">
                <h3 className="font-semibold">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function StartPage() {
  const locale = startLocale(navigator.language);
  const copy = startCopy[locale];
  const name = site.name.trim() || copy.untitled;
  const status = usePreviewStatus();

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = name;
  }, [locale, name]);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip app-backdrop">
      <header className="border-b border-border/70">
        <div className={cn(CONTAINER, "flex h-16 items-center gap-3 font-semibold")}>
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"
          >
            <Sprout className="size-5" />
          </span>
          <span className="truncate">{name}</span>
        </div>
      </header>
      <main className="flex-1">
        <section
          aria-labelledby="start-title"
          className={cn(
            CONTAINER,
            "grid items-center gap-14 py-12 sm:py-16 md:grid-cols-2 md:gap-10 lg:gap-16 lg:py-24",
          )}
        >
          <div className="space-y-6">
            <Eyebrow className={RISE}>{copy.eyebrow}</Eyebrow>
            <h1
              id="start-title"
              className={cn(
                RISE,
                "text-4xl font-semibold tracking-tight text-balance delay-75 sm:text-5xl md:text-4xl lg:text-5xl xl:text-6xl",
              )}
            >
              {copy.title}
            </h1>
            <p
              className={cn(
                RISE,
                "max-w-prose text-lg leading-relaxed text-pretty text-muted-foreground delay-150",
              )}
            >
              {copy.lede}
            </p>
          </div>
          <SiteSketch name={name} status={status} copy={copy} />
        </section>
        <NextSteps copy={copy} />
      </main>
      <footer className={cn(CONTAINER, "py-8 text-center text-sm text-muted-foreground")}>
        {copy.temporary}
      </footer>
    </div>
  );
}

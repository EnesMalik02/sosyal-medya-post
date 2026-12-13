import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { site } from "@/app/site";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col app-backdrop">
      <header className="border-b border-border/70">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 font-semibold">
            <span
              aria-hidden
              className="grid size-8 place-items-center rounded-lg bg-brand text-lg text-brand-foreground"
            >
              k.
            </span>
            <span className="text-base">{site.name}</span>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-12 px-4 py-12 sm:px-6 sm:py-20">
        {children}
      </main>
      <footer className="px-4 py-8 text-center text-xs text-muted-foreground">
        This is your application starter. Publishing it is a separate step.
      </footer>
    </div>
  );
}

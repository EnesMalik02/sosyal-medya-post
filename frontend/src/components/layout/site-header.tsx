import { Link } from "@/components/navigation/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MemberMenu } from "@/features/members";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Ana gezinme" className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/#akis"
            className="hidden min-h-11 items-center rounded-full px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Akış
          </Link>
          <MemberMenu />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

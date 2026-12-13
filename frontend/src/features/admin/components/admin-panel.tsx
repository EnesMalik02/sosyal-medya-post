import { LogOut, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { site } from "@/app/site";
import { Link } from "@/components/navigation/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Eyebrow } from "@/components/typography/eyebrow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routeRest, usePathname } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { adminCopy } from "../copy";
import { ADMIN_PATH, useSignOutAdmin } from "../hooks";

export interface AdminSection {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  render: () => ReactNode;
}

function SectionNav({
  sections,
  activeId,
  label,
}: {
  sections: readonly AdminSection[];
  activeId: string | undefined;
  label: string;
}) {
  return (
    <nav aria-label={label} className="md:w-56 md:shrink-0">
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 md:flex-col md:overflow-visible">
        {sections.map(({ id, label: sectionLabel, icon: Icon, badge }) => (
          <li key={id} className="shrink-0">
            <Link
              to={`${ADMIN_PATH}/${id}`}
              aria-current={id === activeId ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11",
                id === activeId && "bg-muted text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              <span>{sectionLabel}</span>
              {badge ? <Badge className="ml-auto tabular-nums">{badge}</Badge> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AdminPanel({
  title,
  sections,
}: {
  title: string;
  sections: readonly AdminSection[];
}) {
  const copy = adminCopy[site.locale];
  const pathname = usePathname();
  const signOut = useSignOutAdmin();
  const requested = routeRest(pathname, ADMIN_PATH);
  const active = sections.find((section) => section.id === requested) ?? sections[0];

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <Eyebrow>{copy.panel}</Eyebrow>
            <p className="truncate font-semibold">{title}</p>
          </div>
          <ThemeToggle />
          <Button variant="outline" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            <LogOut aria-hidden />
            {copy.signOut}
          </Button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:py-10">
        <SectionNav sections={sections} activeId={active?.id} label={copy.navLabel} />
        {active && (
          <main aria-labelledby="admin-section-title" className="min-w-0 flex-1 space-y-6">
            <h1 id="admin-section-title" className="text-2xl font-semibold tracking-tight">
              {active.label}
            </h1>
            {active.render()}
          </main>
        )}
      </div>
    </div>
  );
}

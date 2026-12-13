import { site } from "@/app/site";
import { Link } from "@/components/navigation/link";
import { cn } from "@/lib/utils";
import { legalCopy } from "../copy";
import { enabledLegalSlugs, legalPath } from "../pages";

export function LegalLinks({ className }: { className?: string }) {
  const copy = legalCopy[site.locale];
  return (
    <nav aria-label={copy.navLabel} className={className}>
      <ul className={cn("flex flex-wrap gap-x-4 gap-y-2 text-sm")}>
        {enabledLegalSlugs().map((slug) => (
          <li key={slug}>
            <Link
              to={legalPath(slug)}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {copy.titles[slug]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

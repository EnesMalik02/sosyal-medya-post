import { site } from "@/app/site";
import { routeRest } from "@/lib/navigation";

export const LEGAL_SLUGS = [
  "privacy",
  "cookies",
  "distance-sales",
  "pre-information",
  "returns",
] as const;

export type LegalSlug = (typeof LEGAL_SLUGS)[number];

const SHOP_ONLY: ReadonlySet<LegalSlug> = new Set(["distance-sales", "pre-information", "returns"]);
const LEGAL_BASE_PATH = "/legal";

export function legalPath(slug: LegalSlug): string {
  return `${LEGAL_BASE_PATH}/${slug}`;
}

export function enabledLegalSlugs(takesOrders = site.takesOrders): LegalSlug[] {
  return LEGAL_SLUGS.filter((slug) => takesOrders || !SHOP_ONLY.has(slug));
}

export function legalSlugFromPath(pathname: string): LegalSlug | undefined {
  const rest = routeRest(pathname, LEGAL_BASE_PATH);
  return enabledLegalSlugs().find((slug) => slug === rest);
}

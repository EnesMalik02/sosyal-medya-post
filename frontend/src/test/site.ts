import { site } from "@/app/site";

type SiteOverrides = Partial<Pick<typeof site, "name" | "locale" | "takesOrders">>;

export function setSite(overrides: SiteOverrides): () => void {
  const previous = { name: site.name, locale: site.locale, takesOrders: site.takesOrders };
  Object.assign(site, overrides);
  return () => {
    Object.assign(site, previous);
  };
}

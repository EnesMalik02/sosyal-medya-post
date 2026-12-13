import { ADMIN_PATH } from "@/features/admin";
import { LegalPage, legalSlugFromPath } from "@/features/legal";
import { routeRest, usePathname } from "@/lib/navigation";
import { AdminPage } from "./admin-page";
import { StartPage } from "./start-page/start-page";

export function AppRoutes() {
  const pathname = usePathname();
  if (routeRest(pathname, ADMIN_PATH) !== undefined) return <AdminPage />;
  const legalSlug = legalSlugFromPath(pathname);
  if (legalSlug) return <LegalPage slug={legalSlug} />;
  return <StartPage />;
}

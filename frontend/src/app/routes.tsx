import { ADMIN_PATH } from "@/features/admin";
import { LegalPage, legalSlugFromPath } from "@/features/legal";
import { routeRest, usePathname } from "@/lib/navigation";
import { AdminPage } from "./admin-page";
import { AuthPage } from "./auth-page";
import { HomePage } from "./home/home-page";

export function AppRoutes() {
  const pathname = usePathname();
  if (routeRest(pathname, ADMIN_PATH) !== undefined) return <AdminPage />;
  const legalSlug = legalSlugFromPath(pathname);
  if (legalSlug) return <LegalPage slug={legalSlug} />;
  if (pathname === "/kayit") return <AuthPage mode="register" />;
  if (pathname === "/giris") return <AuthPage mode="sign-in" />;
  return <HomePage />;
}

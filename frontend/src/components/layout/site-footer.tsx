import { site } from "@/app/site";
import { LegalLinks } from "@/features/legal";
import { Link } from "@/components/navigation/link";
import { Logo } from "./logo";

const footerLinks = [
  { to: "/", label: "Ana sayfa" },
  { to: "/#akis", label: "Akış" },
  { to: "/giris", label: "Giriş yap" },
  { to: "/kayit", label: "Kayıt ol" },
];

export function SiteFooter() {
  return (
    <footer className="bg-band text-band-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div className="text-band-foreground [&_a]:text-band-foreground">
            <Logo />
          </div>
          <p className="max-w-sm text-band-muted">
            {site.name}, kısa yazıların ortak akışı. Bir şey yaz, herkes görsün; vazgeçersen kendi
            yazını istediğin an sil.
          </p>
        </div>
        <nav aria-label="Alt gezinme">
          <ul className="grid gap-1">
            {footerLinks.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 min-w-11 items-center font-semibold text-band-foreground underline-offset-4 hover:text-brand hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-band-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-band-muted sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}
          </p>
          <LegalLinks className="[&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:text-band-muted [&_a:hover]:text-band-foreground" />
        </div>
      </div>
    </footer>
  );
}

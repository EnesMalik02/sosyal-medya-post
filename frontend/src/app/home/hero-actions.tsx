import { Link } from "@/components/navigation/link";
import { useMemberSession } from "@/features/members";

export function HeroActions() {
  const session = useMemberSession();
  const member = session.data?.member;
  if (session.isPending) return <div className="mt-8 h-12" aria-hidden />;
  if (member) {
    return (
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/#akis"
          className="inline-flex min-h-12 items-center rounded-full bg-brand px-7 text-base font-bold text-brand-foreground transition-transform duration-200 ease-standard hover:-translate-y-0.5 active:scale-95"
        >
          Merhaba @{member.username}, bir şey yaz
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <Link
        to="/kayit"
        className="inline-flex min-h-12 items-center rounded-full bg-brand px-7 text-base font-bold text-brand-foreground transition-transform duration-200 ease-standard hover:-translate-y-0.5 active:scale-95"
      >
        Hesap aç, ilk yazını paylaş
      </Link>
      <Link
        to="/giris"
        className="inline-flex min-h-12 items-center rounded-full border border-band-foreground/30 px-6 text-base font-semibold transition-colors hover:bg-band-foreground/10"
      >
        Giriş yap
      </Link>
    </div>
  );
}

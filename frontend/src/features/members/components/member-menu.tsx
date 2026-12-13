import { LogOut } from "lucide-react";
import { Link } from "@/components/navigation/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemberSession, useSignOutMember } from "../hooks";

export function MemberMenu() {
  const session = useMemberSession();
  const signOut = useSignOutMember();

  if (session.isPending) return <Skeleton className="h-11 w-28 rounded-full" />;
  const member = session.data?.member;
  if (!member) {
    return (
      <>
        <Link
          to="/giris"
          className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors hover:bg-secondary"
        >
          Giriş yap
        </Link>
        <Link
          to="/kayit"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition-transform duration-200 ease-standard hover:-translate-y-0.5 active:scale-95"
        >
          Kayıt ol
        </Link>
      </>
    );
  }
  return (
    <>
      <span className="hidden items-center gap-2 px-2 text-sm font-bold sm:inline-flex">
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-brand font-heading text-sm font-extrabold text-brand-foreground"
        >
          {member.username.charAt(0).toUpperCase()}
        </span>
        @{member.username}
      </span>
      <Button
        variant="outline"
        className="min-h-11 rounded-full px-4 text-sm font-semibold"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <LogOut aria-hidden />
        Çıkış yap
      </Button>
    </>
  );
}

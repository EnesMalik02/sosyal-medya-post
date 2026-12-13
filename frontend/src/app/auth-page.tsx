import { AppShell } from "@/components/layout/app-shell";
import { AuthForm, type AuthMode } from "@/features/members";
import { HeroChirps } from "./home/hero-chirps";

const pageCopy = {
  register: {
    title: "Aramıza katıl.",
    lead: "Kullanıcı adını seç, şifreni belirle; hemen ilk yazını paylaşabilirsin.",
    formTitle: "Hesap aç",
  },
  "sign-in": {
    title: "Tekrar hoş geldin.",
    lead: "Giriş yap, akışa bak, aklındakini yaz.",
    formTitle: "Giriş yap",
  },
} as const;

export function AuthPage({ mode }: { mode: AuthMode }) {
  const copy = pageCopy[mode];
  return (
    <AppShell>
      <div className="grid lg:min-h-[36rem] lg:grid-cols-2">
        <section className="relative isolate overflow-hidden bg-band px-4 py-12 text-band-foreground sm:px-10 lg:py-20 lg:pl-[max(2.5rem,calc((100vw-72rem)/2+1.5rem))]">
          <div
            aria-hidden
            className="absolute -bottom-32 -left-24 -z-10 size-96 rounded-full bg-brand/15 blur-3xl"
          />
          <h1 className="animate-rise font-heading text-[clamp(2.75rem,8vw,5.5rem)] leading-[0.92] font-extrabold tracking-[-0.035em]">
            {copy.title}
          </h1>
          <p
            className="mt-5 max-w-sm animate-rise text-lg text-band-muted"
            style={{ animationDelay: "120ms" }}
          >
            {copy.lead}
          </p>
          <div className="mt-10 hidden lg:block">
            <HeroChirps />
          </div>
        </section>
        <section className="flex items-start justify-center px-4 py-12 sm:px-10 lg:items-center lg:py-20">
          <div className="w-full max-w-md animate-rise" style={{ animationDelay: "200ms" }}>
            <h2 className="mb-6 font-heading text-3xl font-extrabold tracking-tight">
              {copy.formTitle}
            </h2>
            <AuthForm mode={mode} />
          </div>
        </section>
      </div>
    </AppShell>
  );
}

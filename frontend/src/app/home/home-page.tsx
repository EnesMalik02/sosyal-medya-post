import { AppShell } from "@/components/layout/app-shell";
import { FeedSection } from "./feed-section";
import { HeroActions } from "./hero-actions";
import { HeroChirps } from "./hero-chirps";

export function HomePage() {
  return (
    <AppShell>
      <section className="relative isolate overflow-hidden bg-band text-band-foreground">
        <div
          aria-hidden
          className="absolute -top-40 -right-32 -z-10 size-[34rem] rounded-full bg-brand/15 blur-3xl"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:min-h-[40rem] lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:py-20">
          <div>
            <h1 className="animate-rise font-heading text-[clamp(3.5rem,13vw,8.5rem)] leading-[0.88] font-extrabold tracking-[-0.04em]">
              Kısa yaz.
              <br />
              Herkes
              <br />
              görsün
              <span
                aria-hidden
                className="ml-1 inline-block h-[0.72em] w-[0.09em] translate-y-[0.04em] animate-caret bg-brand align-baseline"
              />
            </h1>
            <p
              className="mt-7 max-w-md animate-rise text-lg leading-relaxed text-band-muted"
              style={{ "--delay": "150ms" } as React.CSSProperties}
            >
              Cıvıl'da herkesin paylaştığı yazılar tek bir ortak akışta. Hesap aç, aklındakini yaz;
              fikrini değiştirirsen kendi yazını tek dokunuşla sil.
            </p>
            <div className="animate-rise" style={{ "--delay": "250ms" } as React.CSSProperties}>
              <HeroActions />
            </div>
          </div>
          <HeroChirps />
        </div>
      </section>
      <FeedSection />
    </AppShell>
  );
}

import { Composer, Feed } from "@/features/posts";

export function FeedSection() {
  return (
    <section id="akis" aria-labelledby="akis-baslik" className="scroll-mt-16">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-24">
        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-3">
            <h2
              id="akis-baslik"
              className="font-heading text-5xl leading-none font-extrabold tracking-[-0.03em] sm:text-6xl"
            >
              Ortak akış
            </h2>
            <p className="max-w-sm text-lg text-muted-foreground">
              Herkesin paylaştığı yazılar burada, en yenisi en üstte. Okumak için hesap gerekmez.
            </p>
          </div>
          <Composer />
        </div>
        <Feed />
      </div>
    </section>
  );
}

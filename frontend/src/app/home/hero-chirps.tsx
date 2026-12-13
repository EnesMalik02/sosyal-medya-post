import { cn } from "@/lib/utils";

interface Chirp {
  initial: string;
  name: string;
  text: string;
  className: string;
  tilt: string;
  delay: string;
}

const chirps: readonly Chirp[] = [
  {
    initial: "D",
    name: "deniz",
    text: "Sabah simidi aldım, martı yarısını kaptı. Adil takas.",
    className: "left-0 top-2 w-[78%]",
    tilt: "-3deg",
    delay: "0ms",
  },
  {
    initial: "E",
    name: "ece",
    text: "Kadıköy'de yağmur başladı, şemsiyem tabii ki evde.",
    className: "right-0 top-[34%] w-[80%]",
    tilt: "2.5deg",
    delay: "-1.6s",
  },
  {
    initial: "M",
    name: "mert",
    text: "İlk postum bu. Merhaba, Cıvıl!",
    className: "left-[6%] bottom-0 w-[66%]",
    tilt: "-1.5deg",
    delay: "-3s",
  },
];

const avatarTones = ["bg-secondary", "bg-brand", "bg-accent"] as const;

export function HeroChirps() {
  return (
    <div
      aria-hidden
      className="relative mx-auto h-[26rem] w-full max-w-md sm:h-[30rem] lg:max-w-none"
    >
      <div className="absolute inset-x-6 top-10 bottom-4 rounded-[3rem] bg-band-foreground/5 ring-1 ring-band-foreground/10" />
      {chirps.map((chirp, index) => (
        <div
          key={chirp.name}
          className={cn("absolute animate-rise", chirp.className)}
          style={{ "--delay": `${300 + index * 160}ms` } as React.CSSProperties}
        >
          <div
            className="relative animate-bob rounded-3xl bg-card p-4 text-card-foreground shadow-[0_18px_40px_-18px_rgb(0_0_0/0.6)] sm:p-5"
            style={{ "--tilt": chirp.tilt, "--delay": chirp.delay } as React.CSSProperties}
          >
            <div className="mb-2 flex items-center gap-2.5">
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-full font-heading text-sm font-bold text-foreground",
                  avatarTones[index],
                )}
              >
                {chirp.initial}
              </span>
              <span className="text-sm font-bold">@{chirp.name}</span>
              <span className="ml-auto text-xs text-muted-foreground">şimdi</span>
            </div>
            <p className="text-sm leading-snug font-medium sm:text-base">{chirp.text}</p>
            <span className="absolute -bottom-2 left-8 size-5 rotate-45 rounded-sm bg-card" />
          </div>
        </div>
      ))}
    </div>
  );
}

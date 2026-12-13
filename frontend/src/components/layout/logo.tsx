import { site } from "@/app/site";
import { Link } from "@/components/navigation/link";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path
        d="M14 22a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H31l-10 9v-9a8 8 0 0 1-7-8z"
        className="fill-brand"
      />
      <circle cx="25" cy="28" r="3" className="fill-primary" />
      <path d="M34 26l8 3-8 3z" className="fill-primary" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link
      to="/"
      className="group inline-flex min-h-11 items-center gap-2.5 rounded-lg font-heading text-2xl font-extrabold tracking-tight"
    >
      <LogoMark className="size-9 transition-transform duration-300 ease-standard group-hover:-rotate-6 group-active:scale-95" />
      <span>{site.name}</span>
    </Link>
  );
}

import { ArrowLeft, FileWarning, RotateCw } from "lucide-react";
import { useEffect } from "react";
import { site } from "@/app/site";
import { Link } from "@/components/navigation/link";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  businessName,
  useBusinessSettings,
  type BusinessSettings,
} from "@/features/business-settings";
import { problemMessage } from "@/lib/i18n";
import { legalCopy } from "../copy";
import { legalDocuments, legalFacts, type LegalSection } from "../documents";
import type { LegalSlug } from "../pages";

function DraftNote({ text }: { text: string }) {
  const copy = legalCopy[site.locale];
  return (
    <p className="rounded-lg border border-dashed bg-muted/60 p-3 text-sm">
      <strong className="font-semibold">{copy.noteLabel}</strong> {text}
    </p>
  );
}

function Section({ section }: { section: LegalSection }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">{section.heading}</h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="leading-relaxed">
          {paragraph}
        </p>
      ))}
      {section.items && (
        <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
          {section.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.note && <DraftNote text={section.note} />}
    </section>
  );
}

function LegalArticle({ slug, settings }: { slug: LegalSlug; settings: BusinessSettings }) {
  const copy = legalCopy[site.locale];
  const text = legalDocuments[site.locale][slug](
    legalFacts(settings, {
      business: businessName(settings),
      website: window.location.origin,
      labels: copy.factLabels,
      missing: copy.missing,
    }),
  );
  return (
    <article className="space-y-8">
      <header className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{text.title}</h1>
        <Alert role="note">
          <FileWarning aria-hidden />
          <AlertTitle>{copy.draftTitle}</AlertTitle>
          <AlertDescription>{copy.draftBody}</AlertDescription>
        </Alert>
        <p className="text-lg leading-relaxed text-muted-foreground">{text.summary}</p>
        {text.note && <DraftNote text={text.note} />}
      </header>
      {text.sections.map((section) => (
        <Section key={section.heading} section={section} />
      ))}
    </article>
  );
}

function LegalContent({ slug }: { slug: LegalSlug }) {
  const copy = legalCopy[site.locale];
  const settings = useBusinessSettings();
  if (settings.isPending) {
    return (
      <div role="status" aria-label={copy.loading} className="space-y-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    );
  }
  if (settings.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{copy.loadFailed}</AlertTitle>
        <AlertDescription>{problemMessage(settings.error, site.locale)}</AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>
            <RotateCw aria-hidden />
            {copy.retry}
          </Button>
        </AlertAction>
      </Alert>
    );
  }
  return <LegalArticle slug={slug} settings={settings.data} />;
}

export function LegalPage({ slug }: { slug: LegalSlug }) {
  const copy = legalCopy[site.locale];
  const title = copy.titles[slug];

  useEffect(() => {
    document.documentElement.lang = site.locale;
    document.title = [title, site.name].filter(Boolean).join(" · ");
  }, [title]);

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {copy.backHome}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <LegalContent slug={slug} />
      </main>
    </div>
  );
}

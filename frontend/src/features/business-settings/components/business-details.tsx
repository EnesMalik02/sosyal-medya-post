import { ExternalLink, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import { site } from "@/app/site";
import { SOCIAL_ACCOUNTS, hasOpeningHours } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import type { BusinessProfile } from "../api";
import { businessCopy } from "../copy";

interface DetailsProps {
  settings: BusinessProfile;
  className?: string;
}

interface ContactRow {
  key: "address" | "phone" | "email";
  icon: LucideIcon;
  value: string;
  href?: string;
}

function contactRows(settings: BusinessProfile): ContactRow[] {
  const rows: ContactRow[] = [
    { key: "address", icon: MapPin, value: settings.address },
    {
      key: "phone",
      icon: Phone,
      value: settings.phone,
      href: `tel:${settings.phone.replace(/[^\d+]/g, "")}`,
    },
    { key: "email", icon: Mail, value: settings.email, href: `mailto:${settings.email}` },
  ];
  return rows.filter((row) => row.value !== "");
}

export function BusinessContactDetails({ settings, className }: DetailsProps) {
  const copy = businessCopy[site.locale];
  const rows = contactRows(settings);
  if (rows.length === 0) return null;
  return (
    <dl className={cn("space-y-3 text-sm", className)}>
      {rows.map(({ key, icon: Icon, value, href }) => (
        <div key={key}>
          <dt className="sr-only">{copy.labels[key]}</dt>
          <dd className="flex items-start gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 break-words whitespace-pre-line">
              {href ? (
                <a href={href} className="underline-offset-4 hover:underline">
                  {value}
                </a>
              ) : (
                value
              )}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function OpeningHours({ settings, className }: DetailsProps) {
  const copy = businessCopy[site.locale];
  const hasHours = hasOpeningHours(settings);
  if (!hasHours && !settings.hoursNote) return null;
  return (
    <div className={cn("space-y-2 text-sm", className)}>
      {hasHours && (
        <table className="w-full">
          <caption className="sr-only">{copy.hoursTitle}</caption>
          <tbody>
            {settings.openingHours.map((day, index) => (
              <tr key={copy.days[index]} className="border-b border-border/60 last:border-0">
                <th
                  scope="row"
                  className="py-1.5 pr-4 text-left font-normal text-muted-foreground"
                >
                  {copy.days[index]}
                </th>
                <td className="py-1.5 text-right tabular-nums">
                  {day.opens ? `${day.opens} – ${day.closes}` : copy.closed}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {settings.hoursNote && <p className="text-muted-foreground">{settings.hoursNote}</p>}
    </div>
  );
}

export function SocialLinks({ settings, className }: DetailsProps) {
  const copy = businessCopy[site.locale];
  const accounts = SOCIAL_ACCOUNTS.filter((account) => settings.social[account] !== "");
  if (accounts.length === 0) return null;
  return (
    <ul aria-label={copy.socialTitle} className={cn("flex flex-wrap gap-2", className)}>
      {accounts.map((account) => (
        <li key={account}>
          <a
            href={settings.social[account]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors hover:bg-muted pointer-coarse:min-h-11"
          >
            {copy.social[account]}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

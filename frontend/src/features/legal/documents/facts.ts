import type { BusinessProfile } from "@/features/business-settings";
import type { LegalFacts } from "./types";

export type FactLabels = Record<keyof LegalFacts, string>;

export function legalFacts(
  profile: BusinessProfile,
  context: {
    business: string;
    website: string;
    labels: FactLabels;
    missing: (label: string) => string;
  },
): LegalFacts {
  const raw: LegalFacts = {
    business: context.business,
    controller: profile.legalName,
    address: profile.address,
    phone: profile.phone,
    email: profile.email,
    taxOffice: profile.taxOffice,
    taxNumber: profile.taxNumber,
    mersisNumber: profile.mersisNumber,
    website: context.website,
  };
  const facts = { ...raw };
  for (const key of Object.keys(raw) as (keyof LegalFacts)[]) {
    facts[key] = raw[key].trim() || context.missing(context.labels[key]);
  }
  return facts;
}

import type { Localized } from "@/lib/i18n";
import type { LegalSlug } from "../pages";
import { englishDocuments } from "./en";
import { turkishDocuments } from "./tr";
import type { LegalDocument, LegalFacts } from "./types";

export const legalDocuments: Localized<Record<LegalSlug, (facts: LegalFacts) => LegalDocument>> = {
  tr: turkishDocuments,
  en: englishDocuments,
};

export { legalFacts } from "./facts";
export type { LegalDocument, LegalFacts, LegalSection } from "./types";

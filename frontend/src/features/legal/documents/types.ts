export interface LegalFacts {
  business: string;
  controller: string;
  address: string;
  phone: string;
  email: string;
  taxOffice: string;
  taxNumber: string;
  mersisNumber: string;
  website: string;
}

export interface LegalSection {
  heading: string;
  paragraphs?: readonly string[];
  items?: readonly string[];
  note?: string;
}

export interface LegalDocument {
  title: string;
  summary: string;
  sections: readonly LegalSection[];
  note?: string;
}

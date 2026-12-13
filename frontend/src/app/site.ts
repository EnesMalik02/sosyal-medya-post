import type { Locale } from "@/lib/i18n";

export const site: {
  name: string;
  locale: Locale;
  takesOrders: boolean;
  stack: readonly string[];
} = {
  name: "Cıvıl",
  locale: "tr",
  takesOrders: false,
  stack: [],
};

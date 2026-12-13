import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/lib/query-client";

export function renderWithProviders(ui: ReactElement): RenderResult {
  const client = createQueryClient({ queries: { retry: false } });
  return render(<AppProviders client={client}>{ui}</AppProviders>);
}

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { bakerySettings, emptySettings } from "@/test/business";
import { jsonResponse, mockApi, pending } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { LEGAL_SLUGS, type LegalSlug } from "../pages";
import { LegalLinks } from "./legal-links";
import { LegalPage } from "./legal-page";

const COMPLIANCE_CLAIM =
  /(uyumludur|uyumlu olduğunu|uygundur|is compliant|fully compliant|complies with)/i;

function renderLegal(slug: LegalSlug, settings = bakerySettings) {
  mockApi(() => jsonResponse(settings));
  return renderWithProviders(<LegalPage slug={slug} />);
}

describe("LegalPage", () => {
  beforeEach(() => setSite({ locale: "tr", name: "", takesOrders: false }));

  test("waits for the business details", () => {
    mockApi(pending);
    renderWithProviders(<LegalPage slug="privacy" />);
    expect(screen.getByRole("status", { name: "Sayfa yükleniyor" })).toBeInTheDocument();
  });

  test("fills the privacy notice from the business details and marks it as a draft", async () => {
    renderLegal("privacy");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Kişisel Verilerin Korunması Hakkında Aydınlatma Metni",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Taslak metin");
    expect(screen.getByRole("note")).toHaveTextContent("hukuk uzmanına kontrol ettirin");
    expect(screen.getAllByText(new RegExp(bakerySettings.legalName)).length).toBeGreaterThan(0);
    expect(document.title).toBe("KVKK Aydınlatma Metni");
    expect(document.documentElement.lang).toBe("tr");
  });

  test("shows placeholders for details the business has not entered", async () => {
    setSite({ name: "Defne Fırın" });
    renderLegal("privacy", { ...emptySettings, name: "Defne Fırın & Kahve" });
    await screen.findByRole("heading", { level: 1 });
    expect(
      screen.getAllByText(/\[ticari unvan — yönetim panelinden ekleyin\]/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/\[adres — yönetim panelinden ekleyin\]/).length).toBeGreaterThan(0);
  });

  test("never claims legal compliance in either language", async () => {
    for (const locale of ["tr", "en"] as const) {
      setSite({ locale });
      for (const slug of LEGAL_SLUGS) {
        const { container, unmount } = renderLegal(slug);
        await screen.findByRole("heading", { level: 1 });
        expect(screen.getByRole("note")).toBeInTheDocument();
        expect(container.textContent).not.toMatch(COMPLIANCE_CLAIM);
        unmount();
      }
    }
  });

  test("explains the 14-day right of withdrawal on the returns page", async () => {
    renderLegal("returns");
    expect(
      await screen.findByRole("heading", { level: 1, name: "İade ve Cayma Koşulları" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/14 gün/).length).toBeGreaterThan(0);
  });

  test("speaks English when the site does", async () => {
    setSite({ locale: "en" });
    renderLegal("cookies");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Cookie Notice" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Draft text");
    expect(screen.getByRole("note")).toHaveTextContent("does not guarantee compliance");
  });
});

describe("LegalLinks", () => {
  beforeEach(() => setSite({ locale: "tr", takesOrders: false }));

  test("lists only the privacy and cookie pages when the site takes no orders", () => {
    renderWithProviders(<LegalLinks />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/legal/privacy",
      "/legal/cookies",
    ]);
  });

  test("adds the shop pages when the site takes orders", () => {
    setSite({ takesOrders: true });
    renderWithProviders(<LegalLinks />);
    expect(screen.getAllByRole("link")).toHaveLength(LEGAL_SLUGS.length);
    expect(screen.getByRole("link", { name: "Mesafeli Satış Sözleşmesi" })).toHaveAttribute(
      "href",
      "/legal/distance-sales",
    );
  });
});

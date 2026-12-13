import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { bakerySettings, emptySettings } from "@/test/business";
import { setSite } from "@/test/site";
import { BusinessContactDetails, OpeningHours, SocialLinks } from "./business-details";

function PublicDetails({ settings }: { settings: typeof emptySettings }) {
  return (
    <div data-testid="details">
      <BusinessContactDetails settings={settings} />
      <OpeningHours settings={settings} />
      <SocialLinks settings={settings} />
    </div>
  );
}

function dayRow(table: HTMLElement, day: string): HTMLElement {
  const row = within(table).getByRole("rowheader", { name: day }).closest("tr");
  if (!row) throw new Error(`No row for ${day}`);
  return row;
}

describe("public business details", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  test("render nothing while the business has no details", () => {
    render(<PublicDetails settings={emptySettings} />);
    expect(screen.getByTestId("details")).toBeEmptyDOMElement();
  });

  test("show only the rows the business filled in", () => {
    render(<PublicDetails settings={{ ...emptySettings, phone: "+90 216 555 01 27" }} />);
    expect(screen.getByRole("link", { name: "+90 216 555 01 27" })).toHaveAttribute(
      "href",
      "tel:+902165550127",
    );
    expect(screen.queryByText("Adres")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sosyal medya" })).not.toBeInTheDocument();
  });

  test("show the opening hours note even before any hours are set", () => {
    render(<OpeningHours settings={{ ...emptySettings, hoursNote: "Randevuyla çalışıyoruz." }} />);
    expect(screen.getByText("Randevuyla çalışıyoruz.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("show contact rows, opening hours and social accounts", () => {
    render(<PublicDetails settings={bakerySettings} />);
    expect(screen.getByText(bakerySettings.address)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: bakerySettings.email })).toHaveAttribute(
      "href",
      `mailto:${bakerySettings.email}`,
    );
    const hours = screen.getByRole("table", { name: "Çalışma saatleri" });
    expect(dayRow(hours, "Pazartesi")).toHaveTextContent("08:00 – 19:30");
    expect(dayRow(hours, "Pazar")).toHaveTextContent("Kapalı");
    expect(screen.getByText(bakerySettings.hoursNote)).toBeInTheDocument();
    const social = screen.getByRole("list", { name: "Sosyal medya" });
    expect(within(social).getAllByRole("link")).toHaveLength(1);
    expect(within(social).getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      bakerySettings.social.instagram,
    );
  });

  test("use English day names on an English site", () => {
    setSite({ locale: "en" });
    render(<OpeningHours settings={bakerySettings} />);
    expect(dayRow(screen.getByRole("table"), "Saturday")).toHaveTextContent("09:00 – 20:00");
  });
});

import { screen } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import { site } from "@/app/site";
import { jsonResponse, mockApi, pending, problemResponse } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { startCopy, startLocale } from "./copy";
import { StartPage } from "./start-page";

function setBrowserLanguage(language: string) {
  vi.spyOn(navigator, "language", "get").mockReturnValue(language);
}

test("greets an English visitor and says what to do next", async () => {
  setBrowserLanguage("en-GB");
  mockApi(() => jsonResponse({ status: "ready", message: "Your workspace is ready" }));
  renderWithProviders(<StartPage />);
  expect(screen.getByRole("heading", { level: 1, name: startCopy.en.title })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: "Press “Yes, build it”" })).toBeVisible();
  expect(await screen.findByText("Ready to start")).toBeInTheDocument();
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe("Your new site");
});

test("speaks Turkish when the browser does", async () => {
  setBrowserLanguage("tr-TR");
  mockApi(() => jsonResponse({ status: "ready", message: "Your workspace is ready" }));
  renderWithProviders(<StartPage />);
  expect(
    screen.getByRole("heading", { level: 1, name: "Siteniz burada şekillenecek" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 3, name: "“Evet, yap” düğmesine basın" }),
  ).toBeVisible();
  expect(await screen.findByText("Başlamaya hazır")).toBeInTheDocument();
  expect(document.documentElement.lang).toBe("tr");
  expect(screen.getAllByText("Yeni siteniz").length).toBeGreaterThan(0);
});

test("uses no technical words on the page", async () => {
  setBrowserLanguage("en-US");
  mockApi(() => jsonResponse({ status: "ready", message: "Your workspace is ready" }));
  const { container } = renderWithProviders(<StartPage />);
  await screen.findByText("Ready to start");
  expect(container).not.toHaveTextContent(
    /\b(React|TypeScript|Node(\.js)?|Express|PostgreSQL|backend|frontend|database|API)\b/i,
  );
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("waits calmly while the application starts and when it is not reachable yet", async () => {
  setBrowserLanguage("en-US");
  mockApi(pending);
  const view = renderWithProviders(<StartPage />);
  expect(screen.getByRole("status")).toHaveTextContent("Getting ready…");
  view.unmount();
  mockApi(() => problemResponse(503, "Service Unavailable", "The database is unavailable."));
  renderWithProviders(<StartPage />);
  expect(await screen.findByText("Almost ready…")).toBeInTheDocument();
});

test("shows the project's name once it is set", () => {
  setBrowserLanguage("tr");
  mockApi(pending);
  const original = site.name;
  site.name = "Ayşe'nin Bahçesi";
  onTestFinished(() => {
    site.name = original;
  });
  renderWithProviders(<StartPage />);
  expect(screen.getAllByText("Ayşe'nin Bahçesi").length).toBeGreaterThan(0);
  expect(document.title).toBe("Ayşe'nin Bahçesi");
});

test("picks Turkish only for Turkish browsers", () => {
  expect(startLocale("tr")).toBe("tr");
  expect(startLocale("TR-tr")).toBe("tr");
  expect(startLocale("en-US")).toBe("en");
  expect(startLocale("de-DE")).toBe("en");
});

import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { jsonResponse, mockApi, problemResponse } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { WorkspaceHero } from "./workspace-hero";

test("shows the backend's message once the database answers", async () => {
  mockApi(() => jsonResponse({ status: "ready", message: "Hello from the API" }));
  renderWithProviders(<WorkspaceHero />);
  expect(
    await screen.findByRole("heading", { level: 1, name: "Hello from the API" }),
  ).toBeInTheDocument();
  expect(screen.getByText("PostgreSQL connected")).toBeInTheDocument();
});

test("says so when the database is unavailable", async () => {
  mockApi(() =>
    problemResponse(503, "Service Unavailable", "The application database is unavailable."),
  );
  renderWithProviders(<WorkspaceHero />);
  expect(await screen.findByText("Database unavailable")).toBeInTheDocument();
});

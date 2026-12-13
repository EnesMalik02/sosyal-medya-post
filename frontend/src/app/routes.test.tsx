import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { emptySettings } from "@/test/business";
import { jsonResponse, mockApi } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { AppRoutes } from "./routes";

function openAt(path: string) {
  window.history.replaceState(null, "", path);
  mockApi(({ path: apiPath }) => {
    if (apiPath === "/api/settings") return jsonResponse(emptySettings);
    if (apiPath === "/api/admin/session") return jsonResponse({ status: "setup-unavailable" });
    return jsonResponse({ status: "ready", message: "Your workspace is ready" });
  });
  return renderWithProviders(<AppRoutes />);
}

describe("AppRoutes", () => {
  beforeEach(() => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("tr-TR");
    return setSite({ locale: "tr", takesOrders: false });
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  test("opens the start page by default", () => {
    openAt("/");
    expect(
      screen.getByRole("heading", { level: 1, name: "Siteniz burada şekillenecek" }),
    ).toBeInTheDocument();
  });

  test("opens a legal page by its address", async () => {
    openAt("/legal/cookies");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Çerez Bilgilendirmesi" }),
    ).toBeInTheDocument();
  });

  test("opens a page the same way with a trailing slash", async () => {
    openAt("/legal/cookies/");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Çerez Bilgilendirmesi" }),
    ).toBeInTheDocument();
  });

  test("keeps shop pages closed while the site takes no orders", () => {
    openAt("/legal/distance-sales");
    expect(
      screen.getByRole("heading", { level: 1, name: "Siteniz burada şekillenecek" }),
    ).toBeInTheDocument();
  });

  test("opens the admin panel under /admin", async () => {
    openAt("/admin/inbox");
    expect(
      await screen.findByRole("heading", { name: "Yönetim paneli henüz kurulmadı" }),
    ).toBeInTheDocument();
  });

  test("moves between pages without reloading", async () => {
    openAt("/legal/privacy");
    await userEvent.click(await screen.findByRole("link", { name: "Ana sayfa" }));
    expect(window.location.pathname).toBe("/");
    expect(
      screen.getByRole("heading", { level: 1, name: "Siteniz burada şekillenecek" }),
    ).toBeInTheDocument();
  });
});

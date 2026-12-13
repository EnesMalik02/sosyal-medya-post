import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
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
    if (apiPath === "/api/members/session") return jsonResponse({ member: null });
    if (apiPath === "/api/posts") return jsonResponse([]);
    return jsonResponse({ status: "ready", message: "Your workspace is ready" });
  });
  return renderWithProviders(<AppRoutes />);
}

describe("AppRoutes", () => {
  beforeEach(() => setSite({ locale: "tr", takesOrders: false }));

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  test("opens the shared home page by default", async () => {
    openAt("/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kısa yaz.");
    expect(await screen.findByText("Akış şimdilik sessiz.")).toBeInTheDocument();
  });

  test("opens the sign-up and sign-in pages by their addresses", async () => {
    openAt("/kayit");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Aramıza katıl." }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Kullanıcı adı/)).toBeInTheDocument();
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
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kısa yaz.");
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
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kısa yaz.");
  });
});

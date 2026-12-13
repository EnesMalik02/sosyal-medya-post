import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { ContactMessage } from "@/lib/contracts";
import { bakerySettings } from "@/test/business";
import { jsonResponse, mockApi } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { AdminPage } from "./admin-page";

const newMessage: ContactMessage = {
  id: "30000000-0000-4000-8000-000000000001",
  name: "Can Aydın",
  email: "can@example.com",
  phone: "",
  message: "Pazar günü açık mısınız?",
  status: "new",
  createdAt: "2026-12-02T06:10:00.000Z",
};

const samplePost = {
  id: "40000000-0000-4000-8000-000000000001",
  text: "Günaydın herkese!",
  createdAt: "2026-12-02T06:10:00.000Z",
  author: { id: "50000000-0000-4000-8000-000000000001", username: "ayse_k" },
};

function adminApi() {
  let session = "signed-in";
  mockApi(({ method, path }) => {
    if (path === "/api/admin/sign-out" && method === "POST") session = "signed-out";
    if (path.startsWith("/api/admin/session") || path === "/api/admin/sign-out") {
      return jsonResponse({ status: session, email: "owner@example.com" });
    }
    if (path === "/api/admin/contact-messages") return jsonResponse([newMessage]);
    if (path === "/api/admin/posts") return jsonResponse([samplePost]);
    return jsonResponse(bakerySettings);
  });
}

describe("AdminPage", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  test("opens on all shared posts", async () => {
    window.history.replaceState(null, "", "/admin");
    adminApi();
    renderWithProviders(<AdminPage />);
    expect(await screen.findByText(samplePost.text)).toBeInTheDocument();
    expect(screen.getByText("@ayse_k")).toBeInTheDocument();
  });

  test("shows the inbox and counts unread messages", async () => {
    window.history.replaceState(null, "", "/admin/inbox");
    adminApi();
    renderWithProviders(<AdminPage />);
    expect(await screen.findByText(newMessage.message)).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Panel bölümleri" });
    const inbox = within(nav).getByRole("link", { name: /Gelen mesajlar/ });
    expect(inbox).toHaveAttribute("aria-current", "page");
    expect(await within(inbox).findByText("1")).toBeInTheDocument();
    expect(await screen.findByText(bakerySettings.name)).toBeInTheDocument();
  });

  test("switches to the business details section", async () => {
    window.history.replaceState(null, "", "/admin/inbox");
    adminApi();
    renderWithProviders(<AdminPage />);
    await userEvent.click(await screen.findByRole("link", { name: "İşletme bilgileri" }));
    expect(window.location.pathname).toBe("/admin/business");
    expect(await screen.findByLabelText("İşletme adı")).toHaveValue(bakerySettings.name);
  });

  test("signs the owner out", async () => {
    window.history.replaceState(null, "", "/admin");
    adminApi();
    renderWithProviders(<AdminPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Çıkış yap" }));
    expect(
      await screen.findByRole("heading", { name: "Yönetim paneline giriş" }),
    ).toBeInTheDocument();
  });
});

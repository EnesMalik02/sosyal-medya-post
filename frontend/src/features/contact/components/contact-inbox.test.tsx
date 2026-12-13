import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import type { ContactMessage } from "@/lib/contracts";
import { jsonResponse, mockApi, type ApiCall } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { ContactInbox } from "./contact-inbox";

const unread: ContactMessage = {
  id: "20000000-0000-4000-8000-000000000001",
  name: "Burak Yılmaz",
  email: "burak@example.com",
  phone: "",
  message: "Glutensiz ekmeğiniz var mı?",
  status: "new",
  createdAt: "2026-12-01T07:45:00.000Z",
};

const answered: ContactMessage = {
  ...unread,
  id: "20000000-0000-4000-8000-000000000002",
  name: "Selin Koç",
  email: "",
  phone: "0533 444 22 11",
  message: "Doğum günü pastası siparişi almak istiyorum.",
  status: "read",
};

describe("ContactInbox", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  test("guides the owner when no message has arrived", async () => {
    mockApi(() => jsonResponse([]));
    renderWithProviders(<ContactInbox />);
    expect(await screen.findByText("Henüz mesaj yok")).toBeInTheDocument();
  });

  test("lists messages with ways to reply", async () => {
    mockApi(() => jsonResponse([unread, answered]));
    renderWithProviders(<ContactInbox />);
    const list = await screen.findByRole("list", { name: "Gelen mesajlar" });
    expect(within(list).getByText(unread.message)).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: /burak@example.com/ })).toHaveAttribute(
      "href",
      "mailto:burak@example.com",
    );
    expect(within(list).getByRole("link", { name: /0533 444 22 11/ })).toHaveAttribute(
      "href",
      "tel:05334442211",
    );
  });

  test("marks a message as read", async () => {
    const calls: ApiCall[] = [];
    mockApi((call) => {
      if (call.method === "GET") return jsonResponse([unread]);
      calls.push(call);
      return jsonResponse({ ...unread, status: "read" });
    });
    renderWithProviders(<ContactInbox />);
    await userEvent.click(await screen.findByRole("button", { name: "Okundu yap" }));
    expect(await screen.findByRole("button", { name: "Okunmadı yap" })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        method: "PATCH",
        path: `/api/admin/contact-messages/${unread.id}`,
        body: { status: "read" },
      },
    ]);
  });
});

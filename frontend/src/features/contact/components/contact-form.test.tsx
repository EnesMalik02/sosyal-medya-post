import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import { jsonResponse, mockApi, problemResponse, type ApiCall } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { ContactForm } from "./contact-form";

const visitorMessage = "Cumartesi sabahı için 20 kişilik kahvaltı tabağı hazırlayabilir misiniz?";

async function writeMessage(details: { name: string; email?: string; phone?: string }) {
  await userEvent.type(screen.getByLabelText("Adınız"), details.name);
  if (details.email)
    await userEvent.type(screen.getByLabelText("E-posta adresiniz"), details.email);
  if (details.phone)
    await userEvent.type(screen.getByLabelText("Telefon numaranız"), details.phone);
  await userEvent.type(screen.getByLabelText("Mesajınız"), visitorMessage);
  await userEvent.click(screen.getByRole("button", { name: "Mesajı gönder" }));
}

describe("ContactForm", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  test("sends the message and thanks the visitor", async () => {
    const calls: ApiCall[] = [];
    mockApi((call) => {
      calls.push(call);
      return jsonResponse({ received: true }, 202);
    });
    renderWithProviders(<ContactForm />);
    await writeMessage({ name: "Zeynep Arslan", phone: "0532 555 18 07" });
    expect(await screen.findByRole("status")).toHaveTextContent("Teşekkürler, mesajınız alındı.");
    expect(screen.getByRole("heading", { name: "Teşekkürler, mesajınız alındı." })).toHaveFocus();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: "POST",
      path: "/api/contact",
      body: { name: "Zeynep Arslan", phone: "0532 555 18 07", message: visitorMessage },
    });
    await userEvent.click(screen.getByRole("button", { name: "Yeni mesaj yaz" }));
    expect(screen.getByLabelText("Adınız")).toHaveValue("");
  });

  test("asks for a way to reply before sending anything", async () => {
    const calls: ApiCall[] = [];
    mockApi((call) => {
      calls.push(call);
      return jsonResponse({ received: true }, 202);
    });
    renderWithProviders(<ContactForm />);
    await writeMessage({ name: "Zeynep Arslan" });
    expect(
      screen.getByText("Geçerli bir e-posta adresi ya da telefon numarası yazın."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("E-posta adresiniz")).toHaveAttribute("aria-invalid", "true");
    expect(calls).toEqual([]);
  });

  test("marks the required fields and focuses the first one left wrong", async () => {
    renderWithProviders(<ContactForm />);
    expect(screen.getByLabelText("Adınız")).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText("Mesajınız")).toHaveAttribute("aria-required", "true");
    await userEvent.type(screen.getByLabelText("Adınız"), "Zeynep Arslan");
    await userEvent.click(screen.getByRole("button", { name: "Mesajı gönder" }));
    expect(screen.getByLabelText("E-posta adresiniz")).toHaveFocus();
  });

  test("explains when the visitor sent too many messages", async () => {
    mockApi(() => problemResponse(429, "Too Many Requests", "Too many messages."));
    renderWithProviders(<ContactForm />);
    await writeMessage({ name: "Zeynep Arslan", email: "zeynep@example.com" });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.",
    );
  });

  test("links to the privacy notice", () => {
    renderWithProviders(<ContactForm />);
    expect(screen.getByRole("link", { name: "Aydınlatma Metni" })).toHaveAttribute(
      "href",
      "/legal/privacy",
    );
  });

  test("speaks English when the site does", () => {
    setSite({ locale: "en" });
    renderWithProviders(<ContactForm />);
    expect(screen.getByLabelText("Your message")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeInTheDocument();
  });
});

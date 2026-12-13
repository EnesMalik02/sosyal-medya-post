import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import type { AdminSession } from "@/lib/contracts";
import { jsonResponse, mockApi, pending, problemResponse, type ApiCall } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { AdminGate } from "./admin-gate";

const OWNER = { email: "owner@example.com", password: "correct horse battery" };
const signedIn: AdminSession = { status: "signed-in", email: OWNER.email };

function renderGate() {
  return renderWithProviders(
    <AdminGate>
      <p>Panel içeriği</p>
    </AdminGate>,
  );
}

function sessionApi(status: AdminSession["status"], respond: (call: ApiCall) => Response) {
  return mockApi((call) =>
    call.path === "/api/admin/session" ? jsonResponse({ status }) : respond(call),
  );
}

async function fillSetup(password = OWNER.password) {
  await userEvent.type(screen.getByLabelText("E-posta adresi"), OWNER.email);
  await userEvent.type(screen.getByLabelText("Şifre"), password);
  await userEvent.type(screen.getByLabelText("Şifre (tekrar)"), password);
  await userEvent.click(screen.getByRole("button", { name: "Şifremi oluştur" }));
}

describe("AdminGate", () => {
  beforeEach(() => setSite({ locale: "tr", name: "Defne Fırın" }));

  test("shows a loading state while the session is checked", () => {
    mockApi(pending);
    renderGate();
    expect(screen.getByRole("status", { name: "Panel açılıyor" })).toBeInTheDocument();
  });

  test("tells a visitor that only the owner sets the panel up", async () => {
    sessionApi("setup-unavailable", () => jsonResponse({}));
    renderGate();
    expect(
      await screen.findByRole("heading", { name: "Yönetim paneli henüz kurulmadı" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Sahibiyseniz sitenizi Komuta Sandbox'taki önizlemeden açın/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Şifre")).not.toBeInTheDocument();
    expect(screen.queryByText(/kod/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Panel içeriği")).not.toBeInTheDocument();
    expect(document.title).toBe("Yönetim paneli · Defne Fırın");
  });

  test("lets the owner create the first admin password without any code", async () => {
    const calls: ApiCall[] = [];
    sessionApi("setup-required", (call) => {
      calls.push(call);
      return jsonResponse(signedIn, 201);
    });
    renderGate();
    await screen.findByRole("heading", { name: "Yönetici şifrenizi oluşturun" });
    expect(screen.queryByLabelText(/kod/i)).not.toBeInTheDocument();
    await fillSetup();
    expect(await screen.findByText("Panel içeriği")).toBeInTheDocument();
    expect(calls).toEqual([
      {
        method: "POST",
        path: "/api/admin/setup",
        body: { email: OWNER.email, password: OWNER.password },
      },
    ]);
  });

  test("checks the password locally before calling the server", async () => {
    const calls: ApiCall[] = [];
    sessionApi("setup-required", (call) => {
      calls.push(call);
      return jsonResponse(signedIn, 201);
    });
    renderGate();
    await screen.findByRole("heading", { name: "Yönetici şifrenizi oluşturun" });
    await fillSetup("kisa");
    expect(screen.getByText("Şifre en az 10, en fazla 128 karakter olmalı.")).toBeInTheDocument();
    expect(screen.getByLabelText("Şifre")).toHaveFocus();
    expect(calls).toEqual([]);
  });

  test("says when setup is no longer open here", async () => {
    sessionApi("setup-required", () => problemResponse(403, "Forbidden", "Admin setup is closed."));
    renderGate();
    await screen.findByRole("heading", { name: "Yönetici şifrenizi oluşturun" });
    await fillSetup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Panel burada kurulamıyor. Sayfayı yenileyip tekrar deneyin.",
    );
    expect(screen.queryByText("Panel içeriği")).not.toBeInTheDocument();
  });

  test("signs the owner in and rejects a wrong password", async () => {
    let attempts = 0;
    sessionApi("signed-out", () => {
      attempts += 1;
      return attempts === 1
        ? problemResponse(401, "Unauthorized", "The e-mail address or password is not correct.")
        : jsonResponse(signedIn);
    });
    renderGate();
    await screen.findByRole("heading", { name: "Yönetim paneline giriş" });
    expect(screen.getByLabelText("E-posta adresi")).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText("Şifre")).toHaveAttribute("aria-required", "true");
    await userEvent.type(screen.getByLabelText("E-posta adresi"), OWNER.email);
    await userEvent.type(screen.getByLabelText("Şifre"), "yanlis sifre 123");
    await userEvent.click(screen.getByRole("button", { name: "Giriş yap" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "E-posta adresi ya da şifre hatalı.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Giriş yap" }));
    expect(await screen.findByText("Panel içeriği")).toBeInTheDocument();
  });

  test("shows the panel straight away to a signed-in owner", async () => {
    mockApi(() => jsonResponse(signedIn));
    renderGate();
    expect(await screen.findByText("Panel içeriği")).toBeInTheDocument();
  });
});

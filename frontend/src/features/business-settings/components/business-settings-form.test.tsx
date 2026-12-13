import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import { bakerySettings, emptySettings } from "@/test/business";
import { jsonResponse, mockApi, type ApiCall } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { BusinessSettingsForm } from "./business-settings-form";

function settingsApi(initial = emptySettings) {
  const saves: ApiCall[] = [];
  mockApi((call) => {
    if (call.method === "GET") return jsonResponse(initial);
    saves.push(call);
    return jsonResponse({ ...(call.body as object), updatedAt: "2026-12-02T09:00:00.000Z" });
  });
  return saves;
}

function setTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("BusinessSettingsForm", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  test("loads the saved details into the form", async () => {
    settingsApi(bakerySettings);
    renderWithProviders(<BusinessSettingsForm />);
    expect(await screen.findByLabelText("İşletme adı")).toHaveValue(bakerySettings.name);
    expect(screen.getByLabelText("Pazartesi açılış saati")).toHaveValue("08:00");
    expect(screen.getByLabelText("Instagram")).toHaveValue(bakerySettings.social.instagram);
  });

  test("saves the edited details", async () => {
    const saves = settingsApi();
    renderWithProviders(<BusinessSettingsForm />);
    await userEvent.type(await screen.findByLabelText("İşletme adı"), "Mavi Kapı Berber");
    await userEvent.type(screen.getByLabelText("Telefon"), "+90 312 555 44 33");
    setTime("Cuma açılış saati", "10:00");
    setTime("Cuma kapanış saati", "18:00");
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(
      await screen.findByText("Kaydedildi. Değişiklikler sitede görünüyor."),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({
      method: "PUT",
      path: "/api/admin/settings",
      body: {
        name: "Mavi Kapı Berber",
        phone: "+90 312 555 44 33",
        email: "",
      },
    });
    expect((saves[0]?.body as typeof emptySettings).openingHours[4]).toEqual({
      opens: "10:00",
      closes: "18:00",
    });
  });

  test("drops the saved notice once the details change again", async () => {
    settingsApi();
    renderWithProviders(<BusinessSettingsForm />);
    const saved = "Kaydedildi. Değişiklikler sitede görünüyor.";
    await userEvent.type(await screen.findByLabelText("İşletme adı"), "Mavi Kapı Berber");
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByText(saved)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Telefon"), "ara beni");
    expect(screen.queryByText(saved)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(screen.getByText("Kaydedilemedi. İşaretli alanları düzeltin.")).toBeInTheDocument();
    expect(screen.queryByText(saved)).not.toBeInTheDocument();
  });

  test("flags wrong values without saving", async () => {
    const saves = settingsApi();
    renderWithProviders(<BusinessSettingsForm />);
    await userEvent.type(await screen.findByLabelText("Telefon"), "ara beni");
    await userEvent.type(screen.getByLabelText("Instagram"), "instagram.com/defne");
    setTime("Salı açılış saati", "09:00");
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(screen.getByText("Kaydedilemedi. İşaretli alanları düzeltin.")).toBeInTheDocument();
    expect(screen.getByLabelText("Telefon")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Adresi https:// ile başlayarak tam yazın.")).toBeInTheDocument();
    expect(
      screen.getByText("Açılış ve kapanış saatini birlikte, SS:DD biçiminde yazın."),
    ).toBeInTheDocument();
    expect(saves).toEqual([]);
  });
});

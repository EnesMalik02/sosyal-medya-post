import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { jsonResponse, mockApi, pending, problemResponse } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import type { Member, Post } from "@/lib/contracts";
import { Composer } from "./composer";
import { Feed } from "./feed";

const ece: Member = { id: "20000000-0000-4000-8000-000000000001", username: "ece" };
const deniz: Member = { id: "20000000-0000-4000-8000-000000000002", username: "deniz" };

function post(id: number, author: Member, text: string): Post {
  return {
    id: `10000000-0000-4000-8000-00000000000${id}`,
    text,
    createdAt: new Date().toISOString(),
    author,
  };
}

const own = post(1, ece, "Kadıköy'de yağmur başladı.");
const others = post(2, deniz, "Sabah simidi aldım.");

function Page() {
  return (
    <>
      <Composer />
      <Feed />
    </>
  );
}

describe("Feed", () => {
  test("shows a skeleton while posts load", () => {
    mockApi(pending);
    renderWithProviders(<Feed />);
    expect(screen.getByRole("status", { name: "Yazılar yükleniyor" })).toBeInTheDocument();
  });

  test("invites the first post when the feed is empty", async () => {
    mockApi(() => jsonResponse([]));
    renderWithProviders(<Feed />);
    expect(await screen.findByText("Akış şimdilik sessiz.")).toBeInTheDocument();
  });

  test("explains a failure and recovers on retry", async () => {
    let attempts = 0;
    mockApi(() => {
      attempts += 1;
      return attempts === 1
        ? problemResponse(503, "Service Unavailable", "Unavailable")
        : jsonResponse([others]);
    });
    renderWithProviders(<Feed />);
    expect(await screen.findByText("Yazılar yüklenemedi")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(await screen.findByText(others.text)).toBeInTheDocument();
  });

  test("offers delete only on the signed-in member's own posts", async () => {
    mockApi(({ path }) =>
      path === "/api/members/session" ? jsonResponse({ member: ece }) : jsonResponse([own, others]),
    );
    renderWithProviders(<Feed />);
    expect(await screen.findByText(others.text)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /Yazını sil/ })).toHaveLength(1),
    );
  });

  test("asks before deleting and removes the post", async () => {
    let posts = [own, others];
    mockApi(({ method, path }) => {
      if (path === "/api/members/session") return jsonResponse({ member: ece });
      if (method === "DELETE") {
        posts = posts.filter((item) => !path.endsWith(item.id));
        return new Response(null, { status: 204 });
      }
      return jsonResponse(posts);
    });
    renderWithProviders(<Feed />);
    await userEvent.click(await screen.findByRole("button", { name: /Yazını sil/ }));
    expect(screen.getByText("Bu yazı silinsin mi?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Evet, sil" }));
    await waitFor(() => expect(screen.queryByText(own.text)).not.toBeInTheDocument());
    expect(screen.getByText(others.text)).toBeInTheDocument();
  });
});

describe("Composer", () => {
  test("asks a visitor to sign up before writing", async () => {
    mockApi(({ path }) =>
      path === "/api/members/session" ? jsonResponse({ member: null }) : jsonResponse([]),
    );
    renderWithProviders(<Composer />);
    expect(await screen.findByRole("link", { name: "Hesap aç" })).toHaveAttribute("href", "/kayit");
  });

  test("shares a post and clears the field", async () => {
    const saved: Post[] = [];
    mockApi(({ method, path }) => {
      if (path === "/api/members/session") return jsonResponse({ member: ece });
      if (method === "POST") {
        const created = post(3, ece, "Yeni yazı");
        saved.push(created);
        return jsonResponse(created, 201);
      }
      return jsonResponse(saved);
    });
    renderWithProviders(<Page />);
    const field = await screen.findByLabelText(/Ne düşünüyorsun/);
    await userEvent.type(field, "Yeni yazı");
    await userEvent.click(screen.getByRole("button", { name: "Paylaş" }));
    expect(await screen.findByText("Yeni yazı", { selector: "p" })).toBeInTheDocument();
    await waitFor(() => expect(field).toHaveValue(""));
  });

  test("shows the server's message when sharing fails", async () => {
    mockApi(({ method, path }) => {
      if (path === "/api/members/session") return jsonResponse({ member: ece });
      return method === "POST"
        ? problemResponse(400, "Bad Request", "Yazın 1 ile 280 karakter arasında olmalı.")
        : jsonResponse([]);
    });
    renderWithProviders(<Composer />);
    await userEvent.type(await screen.findByLabelText(/Ne düşünüyorsun/), "x");
    await userEvent.click(screen.getByRole("button", { name: "Paylaş" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Yazın 1 ile 280 karakter arasında olmalı.",
    );
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { jsonResponse, mockApi, pending, problemResponse } from "@/test/api-mock";
import { renderWithProviders } from "@/test/render";
import type { Note } from "../api";
import { NotesPanel } from "./notes-panel";

const note: Note = {
  id: "10000000-0000-4000-8000-000000000001",
  text: "A habit tracker for my team",
  createdAt: "2026-11-23T09:30:00.000Z",
};

describe("NotesPanel", () => {
  test("shows a skeleton while notes load", () => {
    mockApi(pending);
    renderWithProviders(<NotesPanel />);
    expect(screen.getByRole("status", { name: "Loading notes" })).toBeInTheDocument();
  });

  test("guides the user when there are no notes", async () => {
    mockApi(() => jsonResponse([]));
    renderWithProviders(<NotesPanel />);
    expect(await screen.findByText("No notes yet")).toBeInTheDocument();
    expect(screen.getByText("0 notes")).toBeInTheDocument();
  });

  test("lists saved notes", async () => {
    mockApi(() => jsonResponse([note]));
    renderWithProviders(<NotesPanel />);
    expect(await screen.findByText(note.text)).toBeInTheDocument();
    expect(screen.getByText("1 note")).toBeInTheDocument();
  });

  test("explains a failure and recovers on retry", async () => {
    let attempts = 0;
    mockApi(() => {
      attempts += 1;
      return attempts === 1
        ? problemResponse(503, "Service Unavailable", "The application database is unavailable.")
        : jsonResponse([note]);
    });
    renderWithProviders(<NotesPanel />);
    expect(await screen.findByText("The application database is unavailable.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(note.text)).toBeInTheDocument();
  });

  test("saves a note and clears the field", async () => {
    const saved: Note[] = [];
    mockApi(({ method }) => {
      if (method !== "POST") return jsonResponse(saved);
      saved.push(note);
      return jsonResponse(note, 201);
    });
    renderWithProviders(<NotesPanel />);
    const field = await screen.findByLabelText("What would you like to build?");
    await userEvent.type(field, note.text);
    await userEvent.click(screen.getByRole("button", { name: /Save note/ }));
    expect(await screen.findByText(note.text)).toBeInTheDocument();
    await waitFor(() => expect(field).toHaveValue(""));
  });

  test("shows the server's validation message", async () => {
    mockApi(({ method }) =>
      method === "POST"
        ? problemResponse(400, "Bad Request", "Enter a note between 1 and 500 characters.")
        : jsonResponse([]),
    );
    renderWithProviders(<NotesPanel />);
    await userEvent.type(await screen.findByLabelText("What would you like to build?"), "x");
    await userEvent.click(screen.getByRole("button", { name: /Save note/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter a note between 1 and 500 characters.",
    );
  });
});

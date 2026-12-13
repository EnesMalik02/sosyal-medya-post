import { z } from "zod";
import { expect, test, vi } from "vitest";
import { jsonResponse, mockApi, problemResponse } from "@/test/api-mock";
import { ApiError, apiRequest } from "./api-client";

const itemSchema = z.object({ id: z.string() });

test("returns validated data", async () => {
  mockApi(() => jsonResponse({ id: "a" }));
  await expect(apiRequest("/item", itemSchema)).resolves.toEqual({ id: "a" });
});

test("surfaces the problem detail", async () => {
  mockApi(() => problemResponse(404, "Not Found", "Note not found."));
  await expect(apiRequest("/item", itemSchema)).rejects.toMatchObject({
    status: 404,
    message: "Note not found.",
  });
});

test("rejects a response that breaks the contract", async () => {
  mockApi(() => jsonResponse({ id: 1 }));
  await expect(apiRequest("/item", itemSchema)).rejects.toBeInstanceOf(ApiError);
});

test("reports an unreachable application", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
  );
  await expect(apiRequest("/item", itemSchema)).rejects.toMatchObject({ status: 0 });
});

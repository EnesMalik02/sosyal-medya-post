import { vi } from "vitest";

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

export type ApiHandler = (call: ApiCall) => Response | Promise<Response>;

export function mockApi(handler: ApiHandler) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost");
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    return Promise.resolve(handler({ method: init?.method ?? "GET", path: url.pathname, body }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function problemResponse(status: number, title: string, detail: string): Response {
  return new Response(JSON.stringify({ type: "about:blank", title, status, detail }), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

export const pending = (): Promise<Response> => new Promise<Response>(() => undefined);

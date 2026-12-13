import type { AddressInfo } from "node:net";
import { createApp, type AppOptions } from "../../src/app.ts";
import type {
  AdminOwner,
  AdminOwnerStore,
  AdminSetupAccess,
} from "../../src/features/admin/admin-owner.ts";
import { PREVIEW_OWNER_HEADER } from "../../src/features/admin/admin.routes.ts";
import { AdminService } from "../../src/features/admin/admin.service.ts";
import { BusinessSettingsService } from "../../src/features/business-settings/business-settings.service.ts";
import { ContactService } from "../../src/features/contact/contact.service.ts";
import { HealthService, type HealthProbe } from "../../src/features/health/health.service.ts";
import { MembersService } from "../../src/features/members/members.service.ts";
import { PostsService } from "../../src/features/posts/posts.service.ts";
import { createLogger } from "../../src/lib/logger.ts";
import { InMemoryAdminRepository } from "./in-memory-admin-repository.ts";
import { InMemoryBusinessSettingsRepository } from "./in-memory-business-settings-repository.ts";
import { InMemoryContactRepository } from "./in-memory-contact-repository.ts";
import { InMemoryMembersRepository } from "./in-memory-members-repository.ts";
import { InMemoryPostsRepository } from "./in-memory-posts-repository.ts";

export const TEST_ADMIN = { email: "owner@example.com", password: "correct horse battery" };
export const ADMIN_SETUP = { adminSetup: "open" } as const;
export const OWNER_HEADERS = { [PREVIEW_OWNER_HEADER]: "1" };

export interface TestServer {
  url: string;
  members: InMemoryMembersRepository;
  posts: InMemoryPostsRepository;
  businessSettings: InMemoryBusinessSettingsRepository;
  contact: InMemoryContactRepository;
  admin: InMemoryAdminRepository;
  close(): Promise<void>;
}

export interface TestServerOptions extends AppOptions {
  adminSetup?: AdminSetupAccess;
  adminOwner?: AdminOwner;
  adminOwnerStore?: AdminOwnerStore;
}

const healthyProbe: HealthProbe = { ping: () => Promise.resolve() };

export async function startTestServer(
  probe: HealthProbe = healthyProbe,
  options: TestServerOptions = {},
): Promise<TestServer> {
  const { adminSetup = "closed", adminOwner, adminOwnerStore, ...appOptions } = options;
  const members = new InMemoryMembersRepository();
  const posts = new InMemoryPostsRepository(members);
  const businessSettings = new InMemoryBusinessSettingsRepository();
  const contact = new InMemoryContactRepository();
  const admin = new InMemoryAdminRepository();
  const app = createApp(
    {
      health: new HealthService(probe),
      members: new MembersService(members),
      posts: new PostsService(posts),
      businessSettings: new BusinessSettingsService(businessSettings),
      contact: new ContactService(contact),
      admin: new AdminService(admin, {
        setup: adminSetup,
        owner: adminOwner,
        ownerStore: adminOwnerStore,
      }),
    },
    createLogger("error", () => undefined),
    appOptions,
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    members,
    posts,
    businessSettings,
    contact,
    admin,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

export async function withServer(
  options: TestServerOptions,
  run: (server: TestServer) => Promise<void>,
): Promise<void> {
  const server = await startTestServer(undefined, options);
  try {
    await run(server);
  } finally {
    await server.close();
  }
}

export function sendJson(
  url: string,
  method: "POST" | "PUT" | "PATCH",
  body: unknown,
  cookie?: string,
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return fetch(url, {
    method,
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export function postJson(url: string, body: unknown, cookie?: string): Promise<Response> {
  return sendJson(url, "POST", body, cookie);
}

export function cookieNamed(response: Response, name: string): string {
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0] ?? "")
    .find((value) => value.startsWith(`${name}=`));
  if (!cookie) throw new Error(`The response did not set a ${name} cookie.`);
  return cookie;
}

export function sessionCookie(response: Response): string {
  return cookieNamed(response, "admin_session");
}

export function requestSetup(
  server: TestServer,
  overrides: Record<string, string> = {},
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`${server.url}/api/admin/setup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ ...TEST_ADMIN, ...overrides }),
  });
}

export async function setUpAdmin(server: TestServer): Promise<string> {
  const response = await requestSetup(server);
  if (response.status !== 201) throw new Error(`Admin setup failed with ${response.status}.`);
  return sessionCookie(response);
}

export function getWithCookie(url: string, cookie: string): Promise<Response> {
  return fetch(url, { headers: { Cookie: cookie } });
}

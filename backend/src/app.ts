import express, { type Express } from "express";
import { adminRoutes, requireAdmin } from "./features/admin/admin.routes.ts";
import type { AdminService } from "./features/admin/admin.service.ts";
import {
  businessSettingsAdminRoutes,
  businessSettingsRoutes,
} from "./features/business-settings/business-settings.routes.ts";
import type { BusinessSettingsService } from "./features/business-settings/business-settings.service.ts";
import { contactAdminRoutes, contactRoutes } from "./features/contact/contact.routes.ts";
import type { ContactService } from "./features/contact/contact.service.ts";
import { healthRoutes } from "./features/health/health.routes.ts";
import type { HealthService } from "./features/health/health.service.ts";
import { membersRoutes } from "./features/members/members.routes.ts";
import type { MembersService } from "./features/members/members.service.ts";
import { postsAdminRoutes, postsRoutes } from "./features/posts/posts.routes.ts";
import type { PostsService } from "./features/posts/posts.service.ts";
import { frontendRoutes } from "./http/frontend.ts";
import { problemHandler, routeNotFound } from "./http/problem.ts";
import { rateLimit } from "./http/rate-limit.ts";
import { requestContext } from "./http/request-context.ts";
import type { Logger } from "./lib/logger.ts";

const MAX_BODY_SIZE = "8kb";
const CONTACT_WINDOW_MS = 10 * 60 * 1000;
const SIGN_IN_WINDOW_MS = 15 * 60 * 1000;
const POST_WINDOW_MS = 10 * 60 * 1000;

export interface AppServices {
  health: HealthService;
  members: MembersService;
  posts: PostsService;
  businessSettings: BusinessSettingsService;
  contact: ContactService;
  admin: AdminService;
}

export interface AppOptions {
  frontendDirectory?: string;
  secureCookies?: boolean;
  trustProxyHops?: number;
  contactLimit?: number;
  signInLimit?: number;
  postLimit?: number;
}

function createLimiters(options: AppOptions) {
  return {
    contact: rateLimit({
      limit: options.contactLimit ?? 5,
      windowMs: CONTACT_WINDOW_MS,
      detail: "Too many messages were sent from here. Please try again in a few minutes.",
    }),
    signIn: rateLimit({
      limit: options.signInLimit ?? 10,
      windowMs: SIGN_IN_WINDOW_MS,
      detail: "Too many sign-in attempts. Please wait 15 minutes and try again.",
    }),
    post: rateLimit({
      limit: options.postLimit ?? 30,
      windowMs: POST_WINDOW_MS,
      detail: "Çok hızlı yazıyorsun. Birkaç dakika sonra tekrar dene.",
    }),
  };
}

export function createApp(
  services: AppServices,
  logger: Logger,
  options: AppOptions = {},
): Express {
  const app = express();
  const limiters = createLimiters(options);
  const secureCookies = options.secureCookies ?? false;
  app.disable("x-powered-by");
  app.set("trust proxy", options.trustProxyHops ?? 0);
  app.use(requestContext(logger));
  app.use(express.json({ limit: MAX_BODY_SIZE }));
  app.use("/api/health", healthRoutes(services.health));
  app.use(
    "/api/members",
    membersRoutes(services.members, { secureCookies, limiter: limiters.signIn }),
  );
  app.use("/api/posts", postsRoutes(services.posts, services.members, limiters.post));
  app.use("/api/settings", businessSettingsRoutes(services.businessSettings));
  app.use("/api/contact", contactRoutes(services.contact, limiters.contact));
  app.use("/api/admin", adminRoutes(services.admin, { secureCookies, limiter: limiters.signIn }));
  app.use("/api/admin", requireAdmin(services.admin));
  app.use("/api/admin/settings", businessSettingsAdminRoutes(services.businessSettings));
  app.use("/api/admin/contact-messages", contactAdminRoutes(services.contact));
  app.use("/api/admin/posts", postsAdminRoutes(services.posts));
  if (options.frontendDirectory) app.use(frontendRoutes(options.frontendDirectory));
  app.use(routeNotFound);
  app.use(problemHandler(logger));
  return app;
}

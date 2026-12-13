import path from "node:path";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { Database } from "./db/database.ts";
import { seedSampleData } from "./db/sample-data.ts";
import { FileAdminOwnerStore } from "./features/admin/admin-owner.ts";
import { PostgresAdminRepository } from "./features/admin/admin.repository.ts";
import { AdminService } from "./features/admin/admin.service.ts";
import { PostgresBusinessSettingsRepository } from "./features/business-settings/business-settings.repository.ts";
import { BusinessSettingsService } from "./features/business-settings/business-settings.service.ts";
import { PostgresContactRepository } from "./features/contact/contact.repository.ts";
import { ContactService } from "./features/contact/contact.service.ts";
import { HealthService } from "./features/health/health.service.ts";
import { PostgresMembersRepository } from "./features/members/members.repository.ts";
import { MembersService } from "./features/members/members.service.ts";
import { PostgresPostsRepository } from "./features/posts/posts.repository.ts";
import { PostsService } from "./features/posts/posts.service.ts";
import { createLogger } from "./lib/logger.ts";

const SHUTDOWN_TIMEOUT_MS = 4000;
const FRONTEND_DIRECTORY = path.resolve(import.meta.dirname, "../../frontend/dist");
const ADMIN_OWNER_FILE = path.resolve(import.meta.dirname, "../../.komuta/admin-owner.json");

const config = loadConfig();
const logger = createLogger(config.logLevel);
const database = new Database(config.databaseUrl, logger);
const businessSettings = new PostgresBusinessSettingsRepository(database, logger);
const contact = new PostgresContactRepository(database);
const membersRepository = new PostgresMembersRepository(database);
const postsRepository = new PostgresPostsRepository(database);
const adminOwnerStore =
  config.adminSetup === "owner-only"
    ? new FileAdminOwnerStore(ADMIN_OWNER_FILE, logger)
    : undefined;
if (config.adminOwnerRejected) {
  logger.warn("The published admin owner settings are not valid, so they were ignored.");
}
const app = createApp(
  {
    health: new HealthService(database),
    members: new MembersService(membersRepository),
    posts: new PostsService(postsRepository),
    businessSettings: new BusinessSettingsService(businessSettings),
    contact: new ContactService(contact),
    admin: new AdminService(new PostgresAdminRepository(database), {
      setup: config.adminSetup,
      owner: config.adminOwner,
      ownerStore: adminOwnerStore,
    }),
  },
  logger,
  {
    frontendDirectory: config.serveFrontend ? FRONTEND_DIRECTORY : undefined,
    secureCookies: config.secureCookies,
    trustProxyHops: config.trustProxyHops,
  },
);

const server = app.listen(config.port, config.host, () => {
  logger.info("API is listening.", { host: config.host, port: config.port });
  if (!config.seedSampleData) return;
  seedSampleData({ members: membersRepository, posts: postsRepository }, logger).catch(
    (error: unknown) => {
      logger.warn("Development sample data was not added.", {
        error: error instanceof Error ? error.name : typeof error,
      });
    },
  );
});

function shutdown(): void {
  server.close(() => {
    void database.close().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

import { z } from "zod";
import {
  parseAdminOwner,
  type AdminOwner,
  type AdminSetupAccess,
} from "./features/admin/admin-owner.ts";
import { LOG_LEVELS, type LogLevel } from "./lib/logger.ts";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);

const optionalSetting = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const environmentSchema = z.object({
  DATABASE_URL: z.string({ error: "DATABASE_URL is required." }).min(1),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  ADMIN_OWNER_EMAIL: optionalSetting,
  ADMIN_OWNER_PASSWORD_HASH: optionalSetting,
  SANDBOX_PREVIEW_HOST: z.string().trim().optional(),
});

export interface AppConfig {
  databaseUrl: string;
  host: string;
  port: number;
  logLevel: LogLevel;
  serveFrontend: boolean;
  secureCookies: boolean;
  trustProxyHops: number;
  adminSetup: AdminSetupAccess;
  adminOwner: AdminOwner | undefined;
  adminOwnerRejected: boolean;
  seedSampleData: boolean;
}

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid configuration. ${problems.join("; ")}`);
  }
  const { DATABASE_URL, HOST, PORT, LOG_LEVEL, NODE_ENV } = result.data;
  const production = NODE_ENV === "production";
  const preview = Boolean(result.data.SANDBOX_PREVIEW_HOST);
  const { ADMIN_OWNER_EMAIL, ADMIN_OWNER_PASSWORD_HASH } = result.data;
  const adminOwner = parseAdminOwner(ADMIN_OWNER_EMAIL, ADMIN_OWNER_PASSWORD_HASH);
  return {
    databaseUrl: DATABASE_URL,
    host: HOST,
    port: PORT,
    logLevel: LOG_LEVEL,
    serveFrontend: production,
    secureCookies: production || preview,
    trustProxyHops: result.data.TRUST_PROXY_HOPS,
    adminSetup: adminSetupAccess(production, preview, HOST),
    adminOwner,
    adminOwnerRejected: !adminOwner && Boolean(ADMIN_OWNER_EMAIL ?? ADMIN_OWNER_PASSWORD_HASH),
    seedSampleData: !production && preview,
  };
}

function adminSetupAccess(production: boolean, preview: boolean, host: string): AdminSetupAccess {
  if (production) return "closed";
  if (preview) return "owner-only";
  return LOOPBACK_HOSTS.has(host) ? "open" : "closed";
}

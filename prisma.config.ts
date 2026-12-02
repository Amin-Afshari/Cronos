import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * App queries use DATABASE_URL (Neon's pooled endpoint). Migrations need a
 * direct connection: the pooler can time out from build environments like
 * Vercel (P1002). Derive the direct host, or use DIRECT_URL if provided.
 */
const appUrl = process.env.DATABASE_URL;
const migrationUrl = process.env.DIRECT_URL ?? appUrl?.replace("-pooler.", ".");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationUrl ?? appUrl,
  },
});

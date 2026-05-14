import type { Config } from "drizzle-kit";

export default {
  schema: "./shared/db/schema.ts",
  out: "./shared/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;

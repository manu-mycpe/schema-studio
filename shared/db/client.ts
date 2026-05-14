import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type Db = ReturnType<typeof drizzle<typeof schema>>;

let _db: Db | null = null;

function init(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.warn("[db] DATABASE_URL not set — db calls will fail.");
    }
    throw new Error(
      "DATABASE_URL is not set. Configure it in .env.local or your hosting environment.",
    );
  }
  const sql = neon(url);
  return drizzle(sql, { schema });
}

/**
 * Lazy Drizzle client. Validates DATABASE_URL on first use rather than at
 * module load, so production builds without env injection don't crash.
 */
export const db = new Proxy({} as Db, {
  get(_t, prop) {
    if (!_db) _db = init();
    // @ts-expect-error indexing via Proxy
    const value = _db[prop];
    return typeof value === "function" ? value.bind(_db) : value;
  },
}) as Db;

export type { Db };

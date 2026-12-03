import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getDatabaseUrl } from "./env";
import { relations } from "./schema/relations";

const globalForDatabase = globalThis as typeof globalThis & {
  formFlowPool?: Pool;
};

export const pool =
  globalForDatabase.formFlowPool ??
  new Pool({
    connectionString: getDatabaseUrl(process.env.DATABASE_URL),
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDatabase.formFlowPool = pool;
}

export const db = drizzle({ client: pool, relations });

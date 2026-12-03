import "dotenv/config";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    "Database connection failed. Set DATABASE_URL in the server environment or local .env file.",
  );
  process.exitCode = 1;
} else {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    console.error("Database connection failed. DATABASE_URL is malformed.");
    process.exitCode = 1;
  }

  if (
    url &&
    ((url.protocol !== "postgres:" && url.protocol !== "postgresql:") ||
      !url.hostname ||
      url.pathname.length < 2)
  ) {
    console.error(
      "Database connection failed. DATABASE_URL must be a PostgreSQL URL with a database name.",
    );
    process.exitCode = 1;
  } else if (url) {
    const pool = new Pool({
      connectionString,
      max: 1,
      connectionTimeoutMillis: 5_000,
    });

    try {
      await pool.query("select 1");
      console.log("Database connection succeeded.");
    } catch {
      console.error(
        "Database connection failed. Check DATABASE_URL and confirm PostgreSQL is reachable.",
      );
      process.exitCode = 1;
    } finally {
      await pool.end();
    }
  }
}

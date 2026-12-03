export function getDatabaseUrl(value: string | undefined): string {
  if (!value) {
    throw new Error(
      "DATABASE_URL is required. Set it in the server environment or local .env file.",
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (
    (url.protocol !== "postgres:" && url.protocol !== "postgresql:") ||
    !url.hostname ||
    url.pathname.length < 2
  ) {
    throw new Error(
      "DATABASE_URL must use postgres:// or postgresql:// and include a database name.",
    );
  }

  return value;
}

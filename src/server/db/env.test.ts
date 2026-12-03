import { describe, expect, it } from "vitest";
import { getDatabaseUrl } from "./env";

describe("getDatabaseUrl", () => {
  it("accepts PostgreSQL URLs with a database name", () => {
    expect(
      getDatabaseUrl("postgresql://formflow:local@localhost:5432/formflow"),
    ).toBe("postgresql://formflow:local@localhost:5432/formflow");
  });

  it("rejects a missing URL without exposing credentials", () => {
    expect(() => getDatabaseUrl(undefined)).toThrow(/DATABASE_URL is required/);
  });

  it("rejects non-PostgreSQL URLs", () => {
    expect(() => getDatabaseUrl("https://example.com/db")).toThrow(
      /must use postgres:\/\//,
    );
  });

  it("rejects PostgreSQL URLs without a database name", () => {
    expect(() =>
      getDatabaseUrl("postgresql://formflow:local@localhost:5432"),
    ).toThrow(/include a database name/);
  });
});

import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env-schema";

const validEnvironment = {
  DATABASE_URL: "postgresql://formflow:local@localhost:5432/formflow",
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET:
    "a-secure-development-secret-with-more-than-32-characters",
  NODE_ENV: "test",
};

describe("parseServerEnv", () => {
  it("accepts valid local server configuration", () => {
    expect(parseServerEnv(validEnvironment).BETTER_AUTH_URL).toBe(
      "http://localhost:3000",
    );
  });

  it("rejects missing database and short auth secrets", () => {
    expect(() =>
      parseServerEnv({
        ...validEnvironment,
        DATABASE_URL: undefined,
        BETTER_AUTH_SECRET: "too-short",
      }),
    ).toThrow();
  });

  it("rejects malformed or non-PostgreSQL database URLs", () => {
    expect(() =>
      parseServerEnv({
        ...validEnvironment,
        DATABASE_URL: "https://example.com/db",
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it("rejects production without HTTPS and Resend configuration", () => {
    expect(() =>
      parseServerEnv({
        ...validEnvironment,
        NODE_ENV: "production",
      }),
    ).toThrow();
  });

  it("allows missing email credentials during the Next.js production build", () => {
    expect(
      parseServerEnv({
        ...validEnvironment,
        NODE_ENV: "production",
        NEXT_PHASE: "phase-production-build",
      }).NODE_ENV,
    ).toBe("production");
  });

  it("requires a protected test-only email sink", () => {
    expect(() =>
      parseServerEnv({
        ...validEnvironment,
        AUTH_EMAIL_TEST_MODE: "true",
      }),
    ).toThrow(/AUTH_TEST_EMAIL_SECRET/);
  });
});

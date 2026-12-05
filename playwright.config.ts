import { randomBytes } from "node:crypto";
import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const authSecret =
  process.env.BETTER_AUTH_SECRET ?? randomBytes(32).toString("base64");
const testEmailSecret =
  process.env.AUTH_TEST_EMAIL_SECRET ?? randomBytes(32).toString("hex");

process.env.BETTER_AUTH_SECRET = authSecret;
process.env.AUTH_TEST_EMAIL_SECRET = testEmailSecret;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 150_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "pnpm exec next dev --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      BETTER_AUTH_URL: "http://127.0.0.1:3100",
      BETTER_AUTH_SECRET: authSecret,
      AUTH_EMAIL_TEST_MODE: "true",
      AUTH_TEST_EMAIL_SECRET: testEmailSecret,
      NEXT_DIST_DIR: ".next-e2e",
      NODE_ENV: "development",
    },
  },
});

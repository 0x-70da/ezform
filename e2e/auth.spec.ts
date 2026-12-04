import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const password = "FormFlow-strong-password-2026";
const testEmailSecret = process.env.AUTH_TEST_EMAIL_SECRET;

async function waitForEmailUrl(
  request: APIRequestContext,
  recipient: string,
  type: "verification" | "password-reset",
) {
  let url: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `/api/test/email?recipient=${encodeURIComponent(recipient)}`,
          { headers: { "x-auth-test-secret": testEmailSecret ?? "" } },
        );
        if (!response.ok()) {
          throw new Error(
            `The test email endpoint returned HTTP ${response.status()} (test secret configured: ${Boolean(testEmailSecret)}).`,
          );
        }
        const result = (await response.json()) as {
          emails: Array<{
            recipient: string;
            type: "verification" | "password-reset";
            url: string;
          }>;
        };
        url = result.emails.find((email) => email.type === type)?.url;
        return url;
      },
      { timeout: 10_000 },
    )
    .toBeTruthy();

  if (!url) {
    throw new Error("The expected authentication email was not captured.");
  }
  return url;
}

async function registerAndVerify(
  page: Page,
  request: APIRequestContext,
  email: string,
) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("FormFlow E2E User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    "verification link",
    { timeout: 30_000 },
  );

  const verificationUrl = await waitForEmailUrl(request, email, "verification");
  await page.goto(verificationUrl);
  await expect(
    page.getByRole("heading", { name: "Email verified" }),
  ).toBeVisible();
}

test("registers, verifies, signs out, and signs back in", async ({
  page,
  request,
}) => {
  const email = `auth-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email);

  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
});

test("validates signup input and completes a password reset", async ({
  page,
  request,
}) => {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Valid Name");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByLabel("Confirm password").fill("different");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();

  const email = `reset-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset instructions" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    "If an account exists",
  );

  const resetUrl = await waitForEmailUrl(request, email, "password-reset");
  await page.goto(resetUrl);
  await page
    .getByLabel("New password", { exact: true })
    .fill("New-FormFlow-password-2026");
  await page
    .getByLabel("Confirm new password")
    .fill("New-FormFlow-password-2026");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    "password has been updated",
  );

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("New-FormFlow-password-2026");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
});

test("redirects unauthenticated users from account settings", async ({
  page,
}) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
});

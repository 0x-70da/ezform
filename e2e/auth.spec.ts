import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  getCapturedEmails,
  password,
  registerAndVerify,
  waitForEmailUrl,
} from "./helpers";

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
  await expect(page).toHaveURL(/\/login$/, { timeout: 30_000 });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: /welcome back/i }),
  ).toBeVisible();

  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Open dashboard" }),
  ).toHaveAttribute("href", "/dashboard");
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Create account", exact: true }),
  ).toHaveCount(0);

  for (const authPage of [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password?token=invalid",
    "/verify-email",
  ]) {
    await page.goto(authPage);
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  }
});

test("notifies an existing account without exposing it in the sign-up response", async ({
  page,
  request,
}) => {
  const email = `duplicate-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email);

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/, { timeout: 30_000 });

  await page.goto("/register");
  await page.getByLabel("Full name").fill("Another Name");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.locator("form").getByRole("status")).toContainText(
    "If an account can be created with these details",
  );
  await expect
    .poll(async () => {
      const emails = await getCapturedEmails(request, email);
      return emails.some((captured) => captured.type === "signup-attempt");
    })
    .toBe(true);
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
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/, { timeout: 30_000 });

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/, { timeout: 30_000 });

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
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account settings" }),
  ).toBeVisible();
});

test("redirects unauthenticated users from account settings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create account" }),
  ).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
});

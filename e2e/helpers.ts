import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const password = "FormFlow-strong-password-2026";
const testEmailSecret = process.env.AUTH_TEST_EMAIL_SECRET;

export type TestEmail = {
  recipient: string;
  type:
    | "verification"
    | "password-reset"
    | "signup-attempt"
    | "workspace-invitation";
  url?: string;
};

export async function getCapturedEmails(
  request: APIRequestContext,
  recipient: string,
) {
  const response = await request.get(
    `/api/test/email?recipient=${encodeURIComponent(recipient)}`,
    { headers: { "x-auth-test-secret": testEmailSecret ?? "" } },
  );
  if (!response.ok()) {
    throw new Error(
      `The test email endpoint returned HTTP ${response.status()} (test secret configured: ${Boolean(testEmailSecret)}).`,
    );
  }
  const result = (await response.json()) as { emails: TestEmail[] };
  return result.emails;
}

export async function waitForEmailUrl(
  request: APIRequestContext,
  recipient: string,
  type: TestEmail["type"],
) {
  let url: string | undefined;
  await expect
    .poll(
      async () => {
        const emails = await getCapturedEmails(request, recipient);
        url = emails.find((email) => email.type === type)?.url;
        return url;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();

  if (!url) {
    throw new Error(`No ${type} email was captured.`);
  }
  return url;
}

export async function registerAndVerify(
  page: Page,
  request: APIRequestContext,
  email: string,
  name = "FormFlow E2E User",
) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    "verification instructions",
    { timeout: 30_000 },
  );

  const verificationUrl = await waitForEmailUrl(request, email, "verification");
  await page.goto(verificationUrl);
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: /welcome back/i }),
  ).toBeVisible();
}

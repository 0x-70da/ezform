import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { registerAndVerify } from "./helpers";

test("redirects unauthenticated visitors to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("shows the shell, active navigation, and real workspace data", async ({
  page,
  request,
}) => {
  const email = `dashboard-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email, "Dashboard Owner");

  await expect(page).toHaveURL(/\/dashboard$/);

  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const banner = page.getByRole("banner");
  await expect(banner.getByText("My workspace", { exact: true })).toBeVisible();

  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: /welcome back, dashboard/i }),
  ).toBeVisible();
  await expect(main.getByText("1 member", { exact: true })).toBeVisible();
  await expect(
    main.getByText("0 pending invitations", { exact: true }),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: "Invite members" }),
  ).toBeVisible();
  await expect(main.getByText("No forms yet", { exact: true })).toBeVisible();
});

test("skip link moves focus to the main content", async ({ page, request }) => {
  const email = `dashboard-skip-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email, "Skip Link User");

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("switches the active workspace from the shell", async ({
  page,
  request,
}) => {
  const email = `dashboard-switch-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email, "Switch Owner");

  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("Second Workspace");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Second Workspace" }),
  ).toBeVisible();

  await page.goto("/dashboard");
  const banner = page.getByRole("banner");
  await expect(
    banner.getByText("Second Workspace", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Change workspace/ }).click();
  await page.getByRole("menuitem", { name: /My workspace/ }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("banner").getByText("My workspace", { exact: true }),
  ).toBeVisible();
});

test("theme toggle switches to dark and persists after reload", async ({
  page,
  request,
}) => {
  const email = `dashboard-theme-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email, "Theme User");

  await page.getByRole("button", { name: "Change theme" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("main")).toBeVisible();

  await page.getByRole("button", { name: "Change theme" }).click();
  await page.getByRole("menuitemradio", { name: "System" }).click();
});

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens the drawer, navigates, and closes with Escape", async ({
    page,
    request,
  }) => {
    const email = `dashboard-mobile-${randomUUID()}@example.test`;
    await registerAndVerify(page, request, email, "Mobile User");

    const navigationToggle = page.getByRole("button", {
      name: "Toggle navigation",
    });
    await expect(navigationToggle).toHaveAttribute("aria-expanded", "false");
    await navigationToggle.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "Workspaces" }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await navigationToggle.click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Workspaces" })
      .click();
    await expect(page).toHaveURL(/\/workspaces$/);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

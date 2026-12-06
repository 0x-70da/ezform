import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { registerAndVerify } from "./helpers";

test("creates, edits, duplicates, archives, restores, and deletes a form draft", async ({
  page,
  request,
}) => {
  const email = `forms-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  await registerAndVerify(page, request, email, "Forms Owner");

  await page.goto("/forms");
  await page.getByLabel("Title").fill(`Contact ${unique}`);
  await page.getByLabel("Description").fill("Contact our support team");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(
    page.getByRole("heading", { name: `Contact ${unique}` }),
  ).toBeVisible();
  await expect(
    page.getByText(/drafts currently store metadata only/i),
  ).toBeVisible();

  const detailsForm = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Save changes" }) });
  await detailsForm.getByLabel("Title").fill(`Support ${unique}`);
  await detailsForm.getByLabel("Slug").fill(`support-${unique}`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByText("Form details saved.", { exact: true }),
  ).toBeVisible();

  await page.goto("/forms");
  await page.getByLabel("Search").fill(`Support ${unique}`);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByRole("link", { name: `Support ${unique}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: `Contact ${unique}` }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: `Support ${unique}` }).click();

  await page.getByRole("button", { name: "Duplicate as draft" }).click();
  await expect(
    page.getByRole("heading", { name: `Support ${unique} copy` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page).toHaveURL(/\/forms\?notice=updated/);
  await page.getByLabel("Status").selectOption("archived");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByRole("link", { name: `Support ${unique} copy` }),
  ).toBeVisible();

  await page.getByRole("link", { name: `Support ${unique} copy` }).click();
  await page.getByRole("button", { name: "Restore to drafts" }).click();
  await expect(page).toHaveURL(/\/forms\?notice=updated/);
  await page.getByLabel("Status").selectOption("active");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page.getByRole("link", { name: `Support ${unique} copy` }).click();
  await page.getByLabel("Confirmation").fill("DELETE");
  await page.getByRole("button", { name: "Delete form" }).click();
  await expect(page).toHaveURL(/\/forms\?notice=deleted/);
  await expect(
    page.getByRole("link", { name: `Support ${unique} copy` }),
  ).toHaveCount(0);
});

test("keeps form access workspace-scoped and blocks workspace deletion", async ({
  page,
  request,
}) => {
  const email = `forms-scope-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email, "Forms Scope Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill("Private workspace form");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+$/);
  await expect(
    page.getByRole("heading", { name: "Private workspace form" }),
  ).toBeVisible();
  const formPath = page.url();

  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("Other workspace");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Other workspace" }),
  ).toBeVisible();
  const otherWorkspacePath = page.url();
  await page.goto("/forms");
  await page.getByLabel("Title").fill("Other workspace protected form");
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.goto(formPath);
  await expect(
    page.getByRole("heading", { name: "This page does not exist" }),
  ).toBeVisible();

  await page.goto(otherWorkspacePath);
  await page
    .getByLabel("Type Other workspace to confirm")
    .fill("Other workspace");
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await expect(
    page.getByText(
      "Delete this workspace's forms before deleting the workspace.",
    ),
  ).toBeVisible();
  await page.goto("/forms");
  await expect(
    page.getByRole("link", { name: "Other workspace protected form" }),
  ).toBeVisible();
});

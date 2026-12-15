import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { password, registerAndVerify, waitForEmailUrl } from "./helpers";

test("provisions, creates, switches, renames, and deletes owned workspaces", async ({
  page,
  request,
}) => {
  const email = `workspace-owner-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, email);

  await page.goto("/workspaces");
  await expect(
    page.getByRole("heading", { name: "Your workspaces" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("My workspace", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "My workspace" }),
  ).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("Product Research");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(
    page.getByText("Workspace settings saved.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Product Research" }),
  ).toBeVisible();

  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("Campaigns");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("heading", { name: "Campaigns" })).toBeVisible();

  await page.goto("/workspaces");
  await expect(
    page.getByRole("main").getByText("Product Research", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set as active" }).click();
  await expect(page).toHaveURL(/\/workspaces\/[0-9a-f-]+(?:\?.*)?$/);
  await expect(
    page.getByRole("heading", { name: "Product Research" }),
  ).toBeVisible();

  await page.goto("/workspaces");
  await page.getByRole("button", { name: "Set as active" }).click();
  await expect(page.getByRole("heading", { name: "Campaigns" })).toBeVisible();
  await page.getByLabel("Type Campaigns to confirm").fill("Campaigns");
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await expect(page).toHaveURL(/\/workspaces\?notice=workspace-deleted$/);
  await expect(
    page.getByText(
      "Workspace deleted. A default workspace will be created the next time you enter workspace management.",
      { exact: true },
    ),
  ).toBeVisible();
});

test("accepts a verified email invitation and enforces member role in the UI", async ({
  browser,
  page,
  request,
}) => {
  const ownerEmail = `workspace-owner-${randomUUID()}@example.test`;
  const memberEmail = `workspace-member-${randomUUID()}@example.test`;
  await registerAndVerify(page, request, ownerEmail);

  await page.goto("/workspaces");
  await page.getByRole("button", { name: "Open workspace" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Product Research");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(
    page.getByText("Workspace settings saved.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Product Research" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/workspaces\/[0-9a-f-]+(?:\?.*)?$/);
  const workspaceId = new URL(page.url()).pathname.split("/").at(-1);
  if (!workspaceId) {
    throw new Error("Workspace route did not include its id.");
  }

  await page.goto("/forms");
  await page.getByLabel("Title").fill("Research intake");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(
    page.getByRole("heading", { name: "Research intake" }),
  ).toBeVisible();
  const researchFormId = new URL(page.url()).pathname.split("/")[2];
  if (!researchFormId)
    throw new Error("Created form route did not include its id.");

  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("Private Workspace");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Private Workspace" }),
  ).toBeVisible();
  const privateWorkspaceId = new URL(page.url()).pathname.split("/").at(-1);
  if (!privateWorkspaceId) {
    throw new Error("Private workspace route did not include its id.");
  }

  await page.goto("/workspaces");
  await page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Product Research" })
    .getByRole("button", { name: "Set as active" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Product Research" }),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByLabel("Email address").fill(memberEmail);
  await page.getByLabel("Invited role").selectOption("VIEWER");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page).toHaveURL(
    new URL(`/workspaces/${workspaceId}?notice=invitation-sent`, page.url())
      .href,
  );
  await expect(
    page.getByText("Invitation sent.", { exact: true }),
  ).toBeVisible();
  const invitationUrl = await waitForEmailUrl(
    request,
    memberEmail,
    "workspace-invitation",
  );

  const inviteeContext = await browser.newContext();
  try {
    const inviteePage = await inviteeContext.newPage();
    await inviteePage.goto(invitationUrl);
    await inviteePage.getByRole("link", { name: "Create an account" }).click();
    await inviteePage.getByLabel("Full name").fill("Invited Editor");
    await inviteePage.getByLabel("Email").fill(memberEmail);
    await inviteePage.getByLabel("Password", { exact: true }).fill(password);
    await inviteePage.getByLabel("Confirm password").fill(password);
    await inviteePage.getByRole("button", { name: "Create account" }).click();
    await expect(inviteePage.locator("form").getByRole("status")).toContainText(
      "verification instructions",
      { timeout: 30_000 },
    );

    const verificationUrl = await waitForEmailUrl(
      request,
      memberEmail,
      "verification",
    );
    await inviteePage.goto(verificationUrl);
    await expect(
      inviteePage.getByRole("heading", { name: "Workspace invitation" }),
    ).toBeVisible({ timeout: 30_000 });
    await inviteePage
      .getByRole("button", { name: "Accept invitation" })
      .click();
    await expect(inviteePage).toHaveURL(
      new URL(
        `/workspaces/${workspaceId}?notice=invitation-accepted`,
        invitationUrl,
      ).href,
      { timeout: 30_000 },
    );
    await expect(
      inviteePage.getByRole("heading", { name: "Product Research" }),
    ).toBeVisible();
    await expect(
      inviteePage.getByRole("button", { name: "Send invite" }),
    ).toHaveCount(0);

    await inviteePage.goto(new URL("/forms", invitationUrl).href);
    await expect(
      inviteePage.getByRole("link", { name: "Research intake" }),
    ).toBeVisible();
    await expect(
      inviteePage.getByRole("heading", { name: "Create a form" }),
    ).toHaveCount(0);
    await inviteePage.getByRole("link", { name: "Research intake" }).click();
    await expect(
      inviteePage.getByRole("button", { name: "Save changes" }),
    ).toHaveCount(0);
    await expect(
      inviteePage.getByRole("button", { name: "Duplicate as draft" }),
    ).toHaveCount(0);
    await expect(
      inviteePage.getByRole("button", { name: "Publish form" }),
    ).toHaveCount(0);
    await expect(
      inviteePage.getByText(
        "Only workspace owners and admins can publish, close, or reopen forms.",
      ),
    ).toBeVisible();
    await inviteePage.goto(
      new URL(`/forms/${researchFormId}/builder`, invitationUrl).href,
    );
    await expect(
      inviteePage.getByText(
        "You have read-only access to this form structure.",
      ),
    ).toBeVisible();
    await expect(
      inviteePage.getByRole("button", { name: "Save changes" }),
    ).toHaveCount(0);
    await expect(
      inviteePage.getByRole("button", { name: /Short text/ }),
    ).toHaveCount(0);
    await inviteePage.goto(
      new URL(`/forms/${researchFormId}/preview`, invitationUrl).href,
    );
    await expect(inviteePage.getByText("Saved draft preview")).toBeVisible();
    await expect(
      inviteePage.getByText("Preview", { exact: true }),
    ).toBeVisible();

    await inviteePage.goto(
      new URL(`/workspaces/${privateWorkspaceId}`, invitationUrl).href,
    );
    await expect(inviteePage).not.toHaveURL(
      new RegExp(`/workspaces/${privateWorkspaceId}$`),
    );
    await expect(
      inviteePage.getByRole("heading", { name: "Private Workspace" }),
    ).toHaveCount(0);

    await page.reload();
    await expect(page.getByText(memberEmail, { exact: true })).toBeVisible();
    await expect(page.getByText("viewer", { exact: true })).toBeVisible();
    await page
      .getByLabel("Type Product Research to confirm")
      .fill("Product Research");
    await page.getByRole("button", { name: "Delete workspace" }).click();
    await expect(
      page.getByText(
        "Remove all other members before deleting this workspace.",
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(
      page.getByText("Member removed from the workspace.", { exact: true }),
    ).toBeVisible();
    await page.goto("/workspaces");
    const productWorkspaceCard = page
      .locator('[data-slot="card"]')
      .filter({ hasText: "Product Research" });
    await productWorkspaceCard
      .getByRole("button", { name: /^(Open workspace|Set as active)$/ })
      .click();
    await expect(
      page.getByRole("banner").getByText("Product Research", { exact: true }),
    ).toBeVisible();
    await page.goto("/forms");
    await page.getByRole("link", { name: "Research intake" }).click();
    await page.getByLabel("Confirmation").fill("DELETE");
    await page.getByRole("button", { name: "Delete form" }).click();
    await expect(page).toHaveURL(/\/forms\?notice=deleted$/);
    await page.goto(`/workspaces/${workspaceId}`);
    await page
      .getByLabel("Type Product Research to confirm")
      .fill("Product Research");
    await page.getByRole("button", { name: "Delete workspace" }).click();
    await expect(page).toHaveURL(/\/workspaces\?notice=workspace-deleted$/);

    await inviteePage.goto(new URL("/workspaces", invitationUrl).href);
    await expect(
      inviteePage.getByRole("heading", { name: "Your workspaces" }),
    ).toBeVisible();
    await expect(
      inviteePage.getByRole("main").getByText("My workspace", { exact: true }),
    ).toBeVisible();
  } finally {
    await inviteeContext.close();
  }
});

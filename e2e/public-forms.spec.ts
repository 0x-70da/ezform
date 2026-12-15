import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { registerAndVerify } from "./helpers";

const CANONICAL_THEME = {
  preset: "light",
  primaryColor: "#ea580c",
  secondaryColor: "#c2410c",
  backgroundColor: "#ffffff",
  textColor: "#1c1917",
  fontFamily: "system",
  fontScale: "standard",
  buttonStyle: "solid",
  borderRadius: "medium",
  inputStyle: "outline",
  progressStyle: "bar",
};

async function slugForTitle(title: string): Promise<string> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const [row] = (
      await pool.query<{ slug: string }>(
        'SELECT "slug" FROM "forms" WHERE "title" = $1',
        [title],
      )
    ).rows;
    if (!row) throw new Error(`No form found for title ${title}`);
    return row.slug;
  } finally {
    await pool.end();
  }
}

async function publishFormWithDefinition(
  title: string,
  definition: Record<string, unknown>,
) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const [form] = (
      await pool.query<{ id: string; slug: string }>(
        'SELECT "id", "slug" FROM "forms" WHERE "title" = $1',
        [title],
      )
    ).rows;
    if (!form) throw new Error(`No form found for title ${title}`);
    const [version] = (
      await pool.query<{ id: string }>(
        'INSERT INTO "form_versions" ("form_id", "version_number", "definition") VALUES ($1, 1, $2::jsonb) RETURNING "id"',
        [form.id, JSON.stringify(definition)],
      )
    ).rows;
    await pool.query(
      'UPDATE "forms" SET "status" = $1, "published_version_id" = $2::uuid, "published_at" = now() WHERE "id" = $3::uuid',
      ["PUBLISHED", version!.id, form.id],
    );
    return form.slug;
  } finally {
    await pool.end();
  }
}

test("renders a published form, validates answers, and hides drafts", async ({
  page,
  request,
}) => {
  const email = `public-form-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const publishedTitle = `Published survey ${unique}`;
  const draftTitle = `Unpublished draft ${unique}`;
  await registerAndVerify(page, request, email, "Public Owner");

  await page.goto("/forms");
  await page.getByLabel("Title").fill(publishedTitle);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(
    page.getByRole("heading", { name: publishedTitle }),
  ).toBeVisible();

  const nameQuestionId = randomUUID();
  const emailQuestionId = randomUUID();
  const choiceQuestionId = randomUUID();
  const ratingQuestionId = randomUUID();
  const yesNoQuestionId = randomUUID();
  const definition = {
    schemaVersion: 2,
    settings: {
      layout: "classic",
      showProgress: true,
      allowBackNavigation: true,
    },
    theme: CANONICAL_THEME,
    welcomeScreen: {
      enabled: true,
      title: `Welcome ${unique}`,
      description: "Tell us what you think.",
    },
    questions: [
      {
        id: nameQuestionId,
        type: "SHORT_TEXT",
        title: "Your name",
        description: "",
        required: true,
        config: { placeholder: "Jane", minLength: null, maxLength: null },
      },
      {
        id: emailQuestionId,
        type: "EMAIL",
        title: "Email address",
        description: "",
        required: true,
        config: { placeholder: "jane@example.com" },
      },
      {
        id: choiceQuestionId,
        type: "MULTIPLE_CHOICE",
        title: "Pick a plan",
        description: "",
        required: true,
        config: {
          options: [
            { id: randomUUID(), label: "Starter" },
            { id: randomUUID(), label: "Team" },
          ],
        },
      },
      {
        id: ratingQuestionId,
        type: "RATING",
        title: "Rate us",
        description: "",
        required: false,
        config: { scale: 5, style: "numbers" },
      },
      {
        id: yesNoQuestionId,
        type: "YES_NO",
        title: "Would you recommend us?",
        description: "",
        required: true,
        config: {},
      },
    ],
    thankYouScreen: { title: "Thanks for your feedback", description: "" },
  };
  const slug = await publishFormWithDefinition(publishedTitle, definition);

  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: publishedTitle }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: `Welcome ${unique}` }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });

  // Invalid submit: inline errors per question plus an error summary.
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("not-an-email");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Please fix 4 errors" }),
  ).toBeVisible();
  await expect(
    page.locator('[role="alert"]', { hasText: "Your name is required." }),
  ).toBeVisible();
  await expect(
    page.locator('[role="alert"]', {
      hasText: "Email address needs a valid email address.",
    }),
  ).toBeVisible();
  await expect(
    page.locator('[role="alert"]', { hasText: "Pick a plan is required." }),
  ).toBeVisible();

  // Valid submit reaches the thank-you screen (nothing is collected yet).
  await page.getByRole("textbox", { name: "Your name" }).fill("Jane");
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("jane@example.com");
  await page.getByRole("radio", { name: "Starter" }).check();
  await page.getByRole("button", { name: "Rate 4" }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Thanks for your feedback" }),
  ).toBeVisible();
  await expect(page.getByText(/not being collected yet/)).toBeVisible();

  // Drafts and unknown slugs are indistinguishable from outside.
  await page.goto("/forms");
  await page.getByLabel("Title").fill(draftTitle);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: draftTitle })).toBeVisible();
  const draftSlug = await slugForTitle(draftTitle);
  await page.goto(`/f/${draftSlug}`);
  await expect(
    page.getByRole("heading", { name: "This form is not available" }),
  ).toBeVisible();

  await page.goto(`/f/no-such-form-${unique}`);
  await expect(
    page.getByRole("heading", { name: "This form is not available" }),
  ).toBeVisible();
});

function conversationalDefinition(unique: string, allowBack: boolean) {
  const nameId = randomUUID();
  const emailId = randomUUID();
  const yesNoId = randomUUID();
  return {
    ids: { nameId, emailId, yesNoId },
    definition: {
      schemaVersion: 2,
      settings: {
        layout: "conversational",
        showProgress: true,
        allowBackNavigation: allowBack,
      },
      theme: CANONICAL_THEME,
      welcomeScreen: {
        enabled: true,
        title: `Welcome ${unique}`,
        description: "One question at a time.",
      },
      questions: [
        {
          id: nameId,
          type: "SHORT_TEXT",
          title: "Your name",
          description: "",
          required: true,
          config: { placeholder: "", minLength: null, maxLength: null },
        },
        {
          id: emailId,
          type: "EMAIL",
          title: "Email address",
          description: "",
          required: true,
          config: { placeholder: "" },
        },
        {
          id: yesNoId,
          type: "YES_NO",
          title: "Would you recommend us?",
          description: "",
          required: true,
          config: {},
        },
      ],
      thankYouScreen: { title: "All done", description: "" },
    },
  };
}

async function createAndPublish(
  page: import("@playwright/test").Page,
  title: string,
  definition: Record<string, unknown>,
): Promise<string> {
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  return publishFormWithDefinition(title, definition);
}

test("walks a conversational form with validation, back-retained answers, and enter-to-continue", async ({
  page,
  request,
}) => {
  const email = `public-convo-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const { ids, definition } = conversationalDefinition(unique, true);
  await registerAndVerify(page, request, email, "Convo Owner");
  const slug = await createAndPublish(
    page,
    `Convo survey ${unique}`,
    definition,
  );

  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: `Welcome ${unique}` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start" }).click();

  await expect(page.getByRole("heading", { name: "Your name" })).toBeVisible();
  await expect(
    page.getByText("Question 1 of 3", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Your name is required.")).toBeVisible();
  await expect(page.locator(":focus")).toHaveAttribute(
    "id",
    `${ids.nameId}-control`,
  );

  const nameInput = page.getByRole("textbox", { name: "Your name" });
  await nameInput.fill("Jane");
  await nameInput.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Email address" }),
  ).toBeVisible();
  await expect(
    page.getByText("Question 2 of 3", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("not-an-email");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Email address needs a valid email address."),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("jane@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Would you recommend us?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await expect(
    page.getByRole("heading", { name: "Email address" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Email address" }),
  ).toHaveValue("jane@example.com");

  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "All done" })).toBeVisible();
  await expect(page.getByText(/not being collected yet/)).toBeVisible();

  const storedValues = await page.evaluate(() => Object.values(localStorage));
  expect(storedValues.join(" ")).not.toContain("jane@example.com");
});

test("hides Back in conversational forms when back navigation is disabled", async ({
  page,
  request,
}) => {
  const email = `public-convo-noback-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const { definition } = conversationalDefinition(unique, false);
  await registerAndVerify(page, request, email, "No Back Owner");
  const slug = await createAndPublish(
    page,
    `No back survey ${unique}`,
    definition,
  );

  await page.goto(`/f/${slug}`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("textbox", { name: "Your name" }).fill("Jane");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Email address" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back", exact: true }),
  ).toHaveCount(0);
});

test("navigates conversationally with reduced motion", async ({
  browser,
  page,
  request,
}) => {
  const email = `public-convo-reduced-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const { definition } = conversationalDefinition(unique, true);
  await registerAndVerify(page, request, email, "Reduced Owner");
  const slug = await createAndPublish(
    page,
    `Reduced motion survey ${unique}`,
    definition,
  );

  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const reducedPage = await context.newPage();
    await reducedPage.goto(`/f/${slug}`);
    await reducedPage.getByRole("button", { name: "Start" }).click();
    await expect(
      reducedPage.getByRole("heading", { name: "Your name" }),
    ).toBeVisible();
    await reducedPage.getByRole("textbox", { name: "Your name" }).fill("Jane");
    await reducedPage.getByRole("button", { name: "Continue" }).click();
    await expect(
      reducedPage.getByRole("heading", { name: "Email address" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

function classicDefinition(
  unique: string,
  progressStyle: "bar" | "steps" | "minimal",
) {
  const nameId = randomUUID();
  const emailId = randomUUID();
  const ratingId = randomUUID();
  return {
    ids: { nameId, emailId, ratingId },
    definition: {
      schemaVersion: 2,
      settings: {
        layout: "classic",
        showProgress: true,
        allowBackNavigation: true,
      },
      theme: { ...CANONICAL_THEME, progressStyle },
      welcomeScreen: { enabled: false, title: "", description: "" },
      questions: [
        {
          id: nameId,
          type: "SHORT_TEXT",
          title: "Your name",
          description: "",
          required: true,
          config: { placeholder: "", minLength: null, maxLength: null },
        },
        {
          id: emailId,
          type: "EMAIL",
          title: "Email address",
          description: "",
          required: true,
          config: { placeholder: "" },
        },
        {
          id: ratingId,
          type: "RATING",
          title: "Rate us",
          description: "",
          required: false,
          config: { scale: 5, style: "numbers" },
        },
      ],
      thankYouScreen: { title: "Classic done", description: "" },
    },
  };
}

test("refines the classic form with steps progress, error summary jumps, and a sticky submit bar", async ({
  page,
  request,
}) => {
  const email = `public-classic-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const { ids, definition } = classicDefinition(unique, "steps");
  await registerAndVerify(page, request, email, "Classic Owner");
  const slug = await createAndPublish(
    page,
    `Classic survey ${unique}`,
    definition,
  );

  await page.goto(`/f/${slug}`);
  await expect(page.getByText("* Required")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Go to question 1: Your name$/ }),
  ).toBeVisible();
  await expect(page.getByText("0 of 3 answered")).toBeVisible();

  // Error summary jumps to the invalid control.
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Please fix 2 errors" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Email address is required." })
    .click();
  await expect(page.locator(":focus")).toHaveAttribute(
    "id",
    `${ids.emailId}-control`,
  );

  // Answering updates steps pills and the sticky-bar count.
  await page.getByRole("textbox", { name: "Your name" }).fill("Jane");
  await expect(
    page.getByRole("button", {
      name: /Go to question 1: Your name \(answered\)/,
    }),
  ).toBeVisible();
  await expect(page.getByText("1 of 3 answered")).toBeVisible();

  // Steps pill jumps to a later question.
  await page
    .getByRole("button", { name: /Go to question 3: Rate us$/ })
    .click();
  await expect(page.locator(":focus")).toHaveAttribute(
    "id",
    `${ids.ratingId}-control`,
  );

  // Submit stays reachable while scrolled (sticky bar).
  await page.evaluate(() => window.scrollTo(0, 0));
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("jane@example.com");
  await page.evaluate(() => window.scrollTo(0, 250));
  await expect(
    page.getByRole("button", { name: "Submit", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Classic done" }),
  ).toBeVisible();
});

test("renders minimal classic progress without the answered label", async ({
  page,
  request,
}) => {
  const email = `public-classic-min-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const { definition } = classicDefinition(unique, "minimal");
  await registerAndVerify(page, request, email, "Minimal Owner");
  const slug = await createAndPublish(
    page,
    `Minimal survey ${unique}`,
    definition,
  );

  await page.goto(`/f/${slug}`);
  await expect(page.getByRole("progressbar")).toBeVisible();
  // The thin bar carries no visible count label of its own; the sticky
  // bar still reports progress when showProgress is on.
  await expect(page.getByText("0 of 3 answered")).toBeVisible();
});

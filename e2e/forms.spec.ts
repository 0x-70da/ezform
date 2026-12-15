import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { registerAndVerify } from "./helpers";

async function saveBuilder(page: Page) {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "All changes saved",
    { timeout: 30_000 },
  );
}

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
    page.getByText(/The structure is stored as a validated draft definition/i),
  ).toBeVisible();
  await expect(
    page.getByText("No questions yet. Add questions in the form builder."),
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
  // The actions menu is client-mounted; on slow connections the first
  // click can land before hydration, so retry until the menu opens.
  await expect
    .poll(
      async () => {
        const open = await page
          .getByRole("menuitem", { name: "Open builder" })
          .count();
        if (!open) {
          await page
            .getByRole("button", { name: `Actions for Support ${unique}` })
            .click();
        }
        return open;
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .toBeGreaterThan(0);
  await expect(
    page.getByRole("menuitem", { name: "Open builder" }),
  ).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Preview" })).toBeVisible();
  await page.keyboard.press("Escape");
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

test("shows and duplicates a seeded structure at mobile width", async ({
  page,
  request,
}) => {
  const email = `forms-structure-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  await registerAndVerify(page, request, email, "Structure Owner");

  await page.goto("/forms");
  await page.getByLabel("Title").fill(`Structure ${unique}`);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+$/);
  const formId = page.url().match(/\/forms\/([0-9a-f-]+)$/)?.[1];
  expect(formId).toBeTruthy();
  await expect(
    page.getByText("No questions yet. Add questions in the form builder."),
  ).toBeVisible();

  const definition = {
    schemaVersion: 1,
    settings: {
      layout: "classic",
      showProgress: true,
      allowBackNavigation: true,
    },
    theme: {
      preset: "default",
      primaryColor: "#0f766e",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
    },
    welcomeScreen: { enabled: false, title: "", description: "" },
    questions: [
      {
        id: randomUUID(),
        type: "SHORT_TEXT",
        title: `Your name ${unique}`,
        description: "",
        required: true,
        config: { placeholder: "", minLength: null, maxLength: null },
      },
      {
        id: randomUUID(),
        type: "MULTIPLE_CHOICE",
        title: `Choose a plan ${unique}`,
        description: "",
        required: false,
        config: {
          options: [
            { id: randomUUID(), label: "Starter" },
            { id: randomUUID(), label: "Team" },
          ],
        },
      },
    ],
    thankYouScreen: { title: "Thank you", description: "" },
  };

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(
      'UPDATE "forms" SET "draft_definition" = $1::jsonb WHERE "id" = $2::uuid',
      [JSON.stringify(definition), formId],
    );
  } finally {
    await pool.end();
  }

  await page.goto(`/forms/${formId}`);
  const structureCard = page.locator('[data-slot="card"]:visible').filter({
    has: page.locator('[data-slot="card-title"]', { hasText: "Structure" }),
  });
  const structure = structureCard.locator("ol");
  await expect(structure.locator("li")).toHaveCount(2);
  await expect(
    structure.locator("li").nth(0).locator("span").first(),
  ).toHaveText("1.");
  await expect(
    structure
      .locator("li")
      .nth(0)
      .getByText(`Your name ${unique}`, { exact: true }),
  ).toBeVisible();
  await expect(structure.locator("li").nth(0)).toContainText("Short text");
  await expect(structure.locator("li").nth(0)).toContainText("Required");
  await expect(
    structure.locator("li").nth(1).locator("span").first(),
  ).toHaveText("2.");
  await expect(
    structure
      .locator("li")
      .nth(1)
      .getByText(`Choose a plan ${unique}`, { exact: true }),
  ).toBeVisible();
  await expect(structure.locator("li").nth(1)).toContainText("Multiple choice");
  await expect(
    page.getByText("Classic layout", { exact: false }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Duplicate as draft" }).click();
  await expect(
    page.getByRole("heading", { name: `Structure ${unique} copy` }),
  ).toBeVisible();
  const duplicateStructureCard = page
    .locator('[data-slot="card"]:visible')
    .filter({
      has: page.locator('[data-slot="card-title"]', { hasText: "Structure" }),
    });
  const duplicateStructure = duplicateStructureCard.locator("ol");
  await expect(duplicateStructure.locator("li")).toHaveCount(2);
  await expect(
    duplicateStructure
      .locator("li")
      .nth(0)
      .getByText(`Your name ${unique}`, { exact: true }),
  ).toBeVisible();
  await expect(
    duplicateStructure
      .locator("li")
      .nth(1)
      .getByText(`Choose a plan ${unique}`, { exact: true }),
  ).toBeVisible();

  await page.goto(`/forms/${formId}`);
  await expect(
    page.getByRole("heading", { name: `Structure ${unique}` }),
  ).toBeVisible();
  const sourceStructure = page
    .locator('[data-slot="card"]:visible')
    .filter({
      has: page.locator('[data-slot="card-title"]', { hasText: "Structure" }),
    })
    .locator("ol");
  await expect(sourceStructure.locator("li")).toHaveCount(2);
  await expect(
    sourceStructure.getByText(`Your name ${unique}`, { exact: true }),
  ).toBeVisible();
  await expect(
    sourceStructure.getByText(`Choose a plan ${unique}`, { exact: true }),
  ).toBeVisible();
});

test("builds, reorders, saves, and reloads a draft form", async ({
  page,
  request,
}) => {
  const email = `form-builder-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const formTitle = `Builder ${unique}`;
  const shortTitle = `Your name ${unique}`;
  const choiceTitle = `Select a plan ${unique}`;
  await registerAndVerify(page, request, email, "Builder Owner");

  await page.goto("/forms");
  await page.getByLabel("Title").fill(formTitle);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: formTitle })).toBeVisible();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder$/, {
    timeout: 60_000,
  });
  const formId = page
    .url()
    .match(/\/forms\/([0-9a-f-]+)\/builder(?:\?.*)?$/)?.[1];
  if (!formId) throw new Error("Builder route did not include its form id.");
  await expect(page.getByRole("heading", { name: formTitle })).toBeVisible();
  await expect(
    page.getByText("No questions yet", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Short text/ }).click();
  await page.getByRole("button", { name: /Multiple choice/ }).click();
  await page.getByLabel("Question title").fill(choiceTitle);
  await page.getByLabel("Required question").check();
  await expect(
    page.getByRole("button", { name: "Undo last edit" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Undo last edit" }).click();
  await expect(page.getByLabel("Required question")).not.toBeChecked();
  await page.getByRole("button", { name: "Redo last edit" }).click();
  await expect(page.getByLabel("Required question")).toBeChecked();

  const choiceHandle = page.getByRole("button", {
    name: `Reorder ${choiceTitle}`,
  });
  await choiceHandle.press("Space");
  await choiceHandle.press("ArrowUp");
  await choiceHandle.press("Space");

  const questions = page.getByRole("list", { name: "Form questions" });
  await expect(questions.getByRole("listitem").nth(0)).toContainText(
    choiceTitle,
  );
  await expect(questions.getByRole("listitem").nth(1)).toContainText(
    "Untitled question",
  );

  await saveBuilder(page);

  let releaseFirstSave: (() => Promise<void>) | undefined;
  let resolveFirstSaveStarted: (() => void) | undefined;
  const firstSaveStarted = new Promise<void>((resolve) => {
    resolveFirstSaveStarted = resolve;
  });
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (
      !releaseFirstSave &&
      request.method() === "POST" &&
      request.headers()["next-action"]
    ) {
      releaseFirstSave = () => route.continue();
      resolveFirstSaveStarted?.();
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Duplicate question 1" }).click();
  await expect(questions.getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await firstSaveStarted;
  await page.getByRole("button", { name: "Delete question 2" }).click();
  await expect(questions.getByRole("listitem")).toHaveCount(2);
  if (!releaseFirstSave) throw new Error("Save request was not intercepted.");
  await releaseFirstSave();
  await saveBuilder(page);
  await page.reload();
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "All changes saved",
  );
  const persistedQuestions = page.getByRole("list", {
    name: "Form questions",
  });
  await expect(persistedQuestions.getByRole("listitem")).toHaveCount(2);
  await expect(persistedQuestions.getByRole("listitem").nth(0)).toContainText(
    choiceTitle,
  );
  await expect(persistedQuestions.getByRole("listitem").nth(0)).toContainText(
    "Required",
  );
  await expect(persistedQuestions.getByRole("listitem").nth(1)).toContainText(
    "Untitled question",
  );

  const shortQuestion = persistedQuestions
    .getByRole("listitem")
    .filter({ hasText: "Short text" });
  await shortQuestion.getByRole("button", { name: /Short text/ }).click();
  await page.getByLabel("Question title").fill(shortTitle);
  await page.getByLabel("Placeholder").fill("Short response");
  await saveBuilder(page);
  await page.reload();
  await expect(
    page.getByRole("list", { name: "Form questions" }).getByText(shortTitle),
  ).toBeVisible();

  const shortQuestionAfterReload = page
    .getByRole("list", { name: "Form questions" })
    .getByRole("listitem")
    .filter({ hasText: "Short text" });
  await shortQuestionAfterReload
    .getByRole("button", { name: /Short text/ })
    .click();
  await page.getByLabel("Question title").fill(`Stale edit ${unique}`);
  await page.getByLabel("Placeholder").fill("Conflict local prompt");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(
      'UPDATE "forms" SET "definition_revision" = "definition_revision" + 1 WHERE "id" = $1::uuid',
      [formId],
    );
  } finally {
    await pool.end();
  }
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText(
      "This form changed since it was loaded. Reload to get the latest version.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reload latest version" }),
  ).toBeVisible();
  await expect(page.getByLabel("Question title")).toHaveValue(
    `Stale edit ${unique}`,
  );
  await expect(page.getByLabel("Placeholder")).toHaveValue(
    "Conflict local prompt",
  );
  const latestVersionReload = page.waitForEvent(
    "framenavigated",
    (frame) => frame === page.mainFrame(),
  );
  await page.getByRole("button", { name: "Reload latest version" }).click();
  await latestVersionReload;
  const latestShortQuestion = page
    .getByRole("list", { name: "Form questions" })
    .getByRole("listitem")
    .filter({ hasText: "Short text" });
  await expect(latestShortQuestion).toContainText(shortTitle);
});

test("recovers a valid local draft after reload and saves it", async ({
  page,
  request,
}) => {
  const email = `form-recovery-${randomUUID()}@example.test`;
  const title = `Recovery ${randomUUID().slice(0, 8)}`;
  await registerAndVerify(page, request, email, "Recovery Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder/);
  const formId = page
    .url()
    .match(/\/forms\/([0-9a-f-]+)\/builder(?:\?.*)?$/)?.[1];
  if (!formId) throw new Error("Builder route did not include its form id.");
  await page.getByRole("button", { name: /Short text/ }).click();
  await page.getByLabel("Question title").fill("Recovered local question");
  await expect
    .poll(() =>
      page.evaluate(
        (id) =>
          Object.keys(localStorage).some(
            (key) =>
              key.includes(id) && key.startsWith("formflow:builder-recovery:"),
          ),
        formId,
      ),
    )
    .toBe(true);

  let sawBeforeUnload = false;
  page.on("dialog", (dialog) => {
    sawBeforeUnload = dialog.type() === "beforeunload";
    void dialog.accept();
  });
  await page.reload();
  expect(sawBeforeUnload).toBe(true);
  await expect(
    page.getByRole("heading", { name: /local draft .* available/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restore local draft" }).click();
  await expect(page.getByLabel("Question title")).toHaveValue(
    "Recovered local question",
  );
  await saveBuilder(page);
  sawBeforeUnload = false;
  await page.reload();
  expect(sawBeforeUnload).toBe(false);
  await expect(page.getByLabel("Question title")).toHaveValue(
    "Recovered local question",
  );
});

test("retries a failed save when Retry save is clicked", async ({
  page,
  request,
}) => {
  const email = `form-retry-${randomUUID()}@example.test`;
  const title = `Retry ${randomUUID().slice(0, 8)}`;
  await registerAndVerify(page, request, email, "Retry Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("link", { name: "Open builder" }).click();
  await page.getByRole("button", { name: /Short text/ }).click();

  let intercepted = false;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (
      !intercepted &&
      request.method() === "POST" &&
      request.headers()["next-action"]
    ) {
      intercepted = true;
      await route.abort("failed");
      return;
    }
    await route.continue();
  });
  await page.getByLabel("Question title").fill("Retry this save");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "Save failed",
    { timeout: 10_000 },
  );
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "All changes saved",
    { timeout: 15_000 },
  );
  expect(intercepted).toBe(true);
  await page.unrouteAll();
  await page.reload();
  await expect(page.getByLabel("Question title")).toHaveValue(
    "Retry this save",
  );
});

test("customizes form appearance, blocks low contrast, and persists settings", async ({
  page,
  request,
}) => {
  const email = `form-appearance-${randomUUID()}@example.test`;
  const title = `Appearance ${randomUUID().slice(0, 8)}`;
  await registerAndVerify(page, request, email, "Appearance Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder/);
  await expect(
    page.getByRole("heading", { name: "Appearance", exact: true }),
  ).toBeVisible();

  const darkPreset = page.getByRole("button", { name: /^Dark/ });
  const customPreset = page.getByRole("button", { name: /^Custom/ });
  await expect(page.getByRole("button", { name: /^Light/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Applying a preset is one edit that saves on Save.
  await darkPreset.click();
  await expect(darkPreset).toHaveAttribute("aria-pressed", "true");
  await saveBuilder(page);

  // Undo restores the previous (light) preset in a single step, and redo
  // reapplies it. History is in-memory, so this happens before any reload.
  await page.getByRole("button", { name: "Undo last edit" }).click();
  await expect(page.getByRole("button", { name: /^Light/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await saveBuilder(page);
  await page.getByRole("button", { name: "Redo last edit" }).click();
  await expect(page.getByRole("button", { name: /^Dark/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await saveBuilder(page);

  // The applied preset survives reload via the saved definition.
  await page.reload();
  await expect(page.getByRole("button", { name: /^Dark/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // A direct edit switches the preset marker to Custom and persists.
  await page.getByLabel("Font family").selectOption("serif");
  await expect(customPreset).toHaveAttribute("aria-pressed", "true");
  await saveBuilder(page);
  await page.reload();
  await expect(page.getByLabel("Font family")).toHaveValue("serif");
  await expect(page.getByRole("button", { name: /^Custom/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Low-contrast colors stay visible, block saving, and explain why.
  // Playwright's fill() cannot drive React-controlled color inputs, so set
  // the value through the native setter and dispatch a bubbling input event.
  async function setColor(label: string, value: string) {
    const input = page.getByLabel(label);
    // React controlled color inputs occasionally miss a single synthetic
    // event, so re-dispatch until the DOM value sticks.
    await expect
      .poll(
        async () => {
          await input.evaluate((element, nextValue) => {
            const colorInput = element as HTMLInputElement;
            const setter = Object.getOwnPropertyDescriptor(
              Object.getPrototypeOf(colorInput) as object,
              "value",
            )?.set;
            setter?.call(colorInput, nextValue);
            colorInput.dispatchEvent(new Event("input", { bubbles: true }));
            colorInput.dispatchEvent(new Event("change", { bubbles: true }));
          }, value);
          return input.inputValue();
        },
        { timeout: 15_000, intervals: [250] },
      )
      .toBe(value);
  }
  await setColor("Background color", "#ffffff");
  await expect(page.getByText("Contrast issues prevent saving")).toBeVisible();
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "Fix theme contrast before saving",
  );
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("builder-save-state")).toHaveText(
    "Fix theme contrast before saving",
  );

  // Correcting the failing pairs re-enables saving and persists on reload.
  await setColor("Text color", "#1c1917");
  await setColor("Primary color", "#ea580c");
  await setColor("Secondary color", "#c2410c");
  await saveBuilder(page);
  await page.reload();
  await expect(page.getByLabel("Text color")).toHaveValue("#1c1917");
  await expect(page.getByLabel("Primary color")).toHaveValue("#ea580c");
  await expect(page.getByLabel("Secondary color")).toHaveValue("#c2410c");
  await expect(page.getByLabel("Font family")).toHaveValue("serif");
});

test("configures every registered question type and persists its settings", async ({
  page,
  request,
}) => {
  const email = `question-config-${randomUUID()}@example.test`;
  const formTitle = `Question config ${randomUUID().slice(0, 8)}`;
  const questionTypes = [
    "Short text",
    "Long text",
    "Multiple choice",
    "Checkboxes",
    "Dropdown",
    "Email",
    "Number",
    "Phone",
    "URL",
    "Date",
    "Rating",
    "Opinion scale",
    "Yes / no",
  ];

  await registerAndVerify(page, request, email, "Question Config Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(formTitle);
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("link", { name: "Open builder" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  for (const type of questionTypes) {
    await page.getByRole("button", { name: new RegExp(`^${type}\\b`) }).click();
  }

  const questions = page.getByRole("list", { name: "Form questions" });
  async function selectQuestion(index: number) {
    await questions
      .getByRole("listitem")
      .nth(index)
      .getByRole("button")
      .nth(1)
      .click();
  }

  await selectQuestion(0);
  await page.getByLabel("Placeholder").fill("Short answer");
  await page.getByLabel("Minimum length").fill("10");
  await page.getByLabel("Maximum length").fill("2");
  await expect(
    page.getByText(
      "Maximum length must be greater than or equal to the minimum.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Fix invalid answer settings before saving"),
  ).toBeVisible();
  await expect(page.getByLabel("Maximum length")).toHaveValue("2");
  await page.getByLabel("Maximum length").fill("20");

  await selectQuestion(1);
  await page.getByLabel("Placeholder").fill("Long response");

  await selectQuestion(2);
  await page.getByLabel("Option 1 label").fill("Starter");
  await page.getByLabel("Option 2 label").fill("Pro");
  await page.getByRole("button", { name: "Move option 2 up" }).press("Enter");
  await expect(
    page.getByRole("list", { name: "Answer options" }).locator("input").nth(0),
  ).toHaveValue("Pro");

  await selectQuestion(3);
  await page.getByLabel("Minimum selections").fill("1");
  await page.getByLabel("Maximum selections").fill("2");

  await selectQuestion(4);
  await page.getByLabel("Placeholder").fill("Choose one");
  await page.getByLabel("Option 1 label").fill("Red");

  await selectQuestion(5);
  await page.getByLabel("Placeholder").fill("name@example.com");

  await selectQuestion(6);
  await page.getByLabel("Placeholder").fill("Age");
  await page.getByLabel("Minimum value").fill("0");
  await page.getByLabel("Maximum value").fill("120");
  await page.getByLabel("Whole numbers only").check();

  await selectQuestion(7);
  await page.getByLabel("Placeholder").fill("(555) 123-4567");

  await selectQuestion(8);
  await page.getByLabel("Placeholder").fill("https://example.com");

  await selectQuestion(9);
  await page.getByLabel("Earliest date").fill("2026-01-01");
  await page.getByLabel("Latest date").fill("2026-12-31");

  await selectQuestion(10);
  await page.getByLabel("Rating scale").fill("7");
  await page.getByLabel("Display style").selectOption("numbers");

  await selectQuestion(11);
  await page.getByLabel("Minimum value").fill("2");
  await page.getByLabel("Maximum value").fill("9");
  await page.getByLabel("Minimum label").fill("Not likely");
  await page.getByLabel("Maximum label").fill("Very likely");

  await selectQuestion(12);
  await expect(
    page.getByText(
      "Yes / no questions do not have additional answer settings.",
    ),
  ).toBeVisible();

  await saveBuilder(page);
  await page.reload();

  await selectQuestion(0);
  await expect(page.getByLabel("Placeholder")).toHaveValue("Short answer");
  await expect(page.getByLabel("Minimum length")).toHaveValue("10");
  await expect(page.getByLabel("Maximum length")).toHaveValue("20");
  await selectQuestion(2);
  await expect(
    page.getByRole("list", { name: "Answer options" }).locator("input").nth(0),
  ).toHaveValue("Pro");
  await selectQuestion(6);
  await expect(page.getByLabel("Whole numbers only")).toBeChecked();
  await expect(page.getByLabel("Maximum value")).toHaveValue("120");
  await selectQuestion(9);
  await expect(page.getByLabel("Earliest date")).toHaveValue("2026-01-01");
  await selectQuestion(10);
  await expect(page.getByLabel("Rating scale")).toHaveValue("7");
  await expect(page.getByLabel("Display style")).toHaveValue("numbers");
  await selectQuestion(11);
  await expect(page.getByLabel("Minimum label")).toHaveValue("Not likely");
  await expect(page.getByLabel("Maximum label")).toHaveValue("Very likely");
});

test("shows publish readiness in the builder and previews the saved draft", async ({
  page,
  request,
}) => {
  const email = `form-preview-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const formTitle = `Preview ${unique}`;
  const questionTitle = `Pick a plan ${unique}`;
  await registerAndVerify(page, request, email, "Preview Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(formTitle);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: formTitle })).toBeVisible();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder$/, {
    timeout: 60_000,
  });
  const formId = page.url().match(/\/forms\/([0-9a-f-]+)\/builder$/)?.[1];
  if (!formId) throw new Error("Builder route did not include its form id.");

  const readiness = page.getByRole("heading", { name: "Publish readiness" });
  await expect(readiness).toBeVisible();
  await expect(page.getByText("Add at least one question")).toBeVisible();

  await page.getByRole("button", { name: /Multiple choice/ }).click();
  await expect(page.getByText("needs a question title")).toBeVisible();
  await expect(page.getByText("without a label")).toBeVisible();

  await page
    .getByRole("button", { name: /Go to question/ })
    .first()
    .click();
  await expect(page.getByLabel("Question title")).toBeVisible();
  await page.getByLabel("Question title").fill(questionTitle);
  await page.getByLabel("Option 1 label").fill("Starter");
  await page.getByLabel("Option 2 label").fill("Team");
  await saveBuilder(page);
  await expect(page.getByText("No validation issues found")).toBeVisible();

  await page.getByRole("link", { name: "Preview" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/preview$/, {
    timeout: 60_000,
  });
  await expect(page.getByText("Saved draft preview")).toBeVisible();
  await expect(
    page.getByText("No validation issues", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: questionTitle }),
  ).toBeVisible();
  await expect(page.getByText("Question 1 of 1")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Starter" })).toBeDisabled();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  await expect(page.getByText("End of preview")).toBeVisible();

  // Classic layout preview stacks every question between the screens.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const [row] = (
      await pool.query<{ draft_definition: Record<string, unknown> }>(
        'SELECT "draft_definition" FROM "forms" WHERE "id" = $1::uuid',
        [formId],
      )
    ).rows;
    const definition = {
      ...row!.draft_definition,
      settings: {
        ...(row!.draft_definition.settings as Record<string, unknown>),
        layout: "classic",
      },
      welcomeScreen: {
        enabled: true,
        title: `Welcome ${unique}`,
        description: "",
      },
    };
    await pool.query(
      'UPDATE "forms" SET "draft_definition" = $1::jsonb WHERE "id" = $2::uuid',
      [JSON.stringify(definition), formId],
    );
  } finally {
    await pool.end();
  }
  await page.reload();
  await expect(
    page.getByRole("heading", { name: `Welcome ${unique}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: questionTitle }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "Team" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();

  // An empty form previews with its blocking issue called out.
  await page.goto("/forms");
  await page.getByLabel("Title").fill(`Empty preview ${unique}`);
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("link", { name: "Preview form" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/preview$/);
  await expect(page.getByText("Saved draft preview")).toBeVisible();
  await expect(
    page.getByText("Add at least one question before publishing"),
  ).toBeVisible();
});

test("asks before leaving the builder with unsaved changes", async ({
  page,
  request,
}) => {
  const email = `form-leave-${randomUUID()}@example.test`;
  const title = `Leave guard ${randomUUID().slice(0, 8)}`;
  await registerAndVerify(page, request, email, "Leave Guard Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder$/, {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: /Short text/ }).click();
  await page.getByLabel("Question title").fill("Unsaved question");

  await page.getByRole("link", { name: "Form details" }).click();
  await expect(
    page.getByRole("heading", { name: "Leave without saving?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(/\/builder$/);
  await expect(page.getByLabel("Question title")).toHaveValue(
    "Unsaved question",
  );

  await page.getByRole("link", { name: "Form details" }).click();
  await expect(
    page.getByRole("heading", { name: "Leave without saving?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ignore", exact: true }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+$/);
});

test("publishes, isolates draft edits, republishes, closes, and reopens a form", async ({
  page,
  request,
}) => {
  const email = `form-publish-${randomUUID()}@example.test`;
  const unique = randomUUID().slice(0, 8);
  const title = `Publish flow ${unique}`;
  await registerAndVerify(page, request, email, "Publish Owner");
  await page.goto("/forms");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("link", { name: "Open builder" }).click();
  await expect(page).toHaveURL(/\/forms\/[0-9a-f-]+\/builder$/, {
    timeout: 60_000,
  });
  // The palette button is client-mounted; retry the click until the
  // editor appears (slow remote hydration can swallow the first click).
  await expect
    .poll(
      async () => {
        const count = await page.getByLabel("Question title").count();
        if (!count) {
          await page.getByRole("button", { name: /Short text/ }).click();
        }
        return count;
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .toBeGreaterThan(0);
  await page.getByLabel("Question title").fill(`Original question ${unique}`);
  await saveBuilder(page);

  const formId = page.url().match(/\/forms\/([0-9a-f-]+)\/builder$/)?.[1];
  if (!formId) throw new Error("Builder route did not include its form id.");
  await page.getByRole("link", { name: "Form details" }).click();
  await expect(page.getByText("Publishing", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Publish form" }).click();
  await expect(
    page.getByText("Form published. It is now live at the public URL below."),
  ).toBeVisible();
  await expect(page.getByText(/Published · v1/)).toBeVisible();

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let slug: string;
  try {
    const [row] = (
      await pool.query<{ slug: string }>(
        'SELECT "slug" FROM "forms" WHERE "id" = $1::uuid',
        [formId],
      )
    ).rows;
    slug = row!.slug;
  } finally {
    await pool.end();
  }

  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: `Original question ${unique}` }),
  ).toBeVisible();

  // Draft edits stay private until republished.
  await page.goto(`/forms/${formId}/builder`);
  await page.getByLabel("Question title").fill(`Updated question ${unique}`);
  await saveBuilder(page);
  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: `Original question ${unique}` }),
  ).toBeVisible();
  await page.goto(`/forms/${formId}`);
  await expect(page.getByText("Unpublished changes")).toBeVisible();
  await page.getByRole("button", { name: "Publish new version" }).click();
  await expect(
    page.getByText("Form published. It is now live at the public URL below."),
  ).toBeVisible();
  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: `Updated question ${unique}` }),
  ).toBeVisible();

  // Close takes the public page offline; reopen brings the same snapshot back.
  await page.goto(`/forms/${formId}`);
  await page.getByRole("button", { name: "Close form" }).click();
  await expect(
    page.getByText("Form closed. Its public page is offline."),
  ).toBeVisible();
  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: "This form is not available" }),
  ).toBeVisible();

  await page.goto(`/forms/${formId}`);
  await page.getByRole("button", { name: "Reopen form" }).click();
  await expect(
    page.getByText("Form reopened. It is live again at the public URL below."),
  ).toBeVisible();
  await page.goto(`/f/${slug}`);
  await expect(
    page.getByRole("heading", { name: `Updated question ${unique}` }),
  ).toBeVisible();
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
  ).toBeVisible({ timeout: 30_000 });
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

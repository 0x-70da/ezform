import { describe, expect, it } from "vitest";
import {
  createEmptyFormDefinition,
  createQuestion,
  formDefinitionSchema,
  updateTheme,
  validateForPublishing,
  type FormDefinition,
} from ".";

function withQuestions(
  questions: FormDefinition["questions"],
  overrides?: Partial<FormDefinition>,
): FormDefinition {
  return formDefinitionSchema.parse({
    ...createEmptyFormDefinition(),
    questions,
    ...overrides,
  });
}

function codes(definition: FormDefinition, title?: string) {
  return validateForPublishing(
    definition,
    title === undefined ? undefined : { title },
  ).issues.map((issue) => issue.code);
}

describe("validateForPublishing", () => {
  it("marks a complete definition ready", () => {
    const choice = createQuestion("MULTIPLE_CHOICE");
    if (choice.type !== "MULTIPLE_CHOICE")
      throw new Error("Expected multiple choice");
    const definition = withQuestions([
      { ...createQuestion("SHORT_TEXT"), title: "Your name" },
      {
        ...choice,
        title: "Pick a plan",
        config: {
          options: [
            { id: choice.config.options[0]!.id, label: "Starter" },
            { id: choice.config.options[1]!.id, label: "Team" },
          ],
        },
      },
    ]);
    const result = validateForPublishing(definition, { title: "Survey" });
    expect(result).toEqual({ ready: true, issues: [] });
  });

  it("flags an empty form title only when metadata is supplied", () => {
    const definition = withQuestions([
      { ...createQuestion("YES_NO"), title: "OK?" },
    ]);
    expect(codes(definition, "   ")).toContain("FORM_TITLE_REQUIRED");
    expect(codes(definition)).not.toContain("FORM_TITLE_REQUIRED");
    expect(codes(definition, "Survey")).not.toContain("FORM_TITLE_REQUIRED");
  });

  it("flags zero questions and keeps ordering stable", () => {
    const result = validateForPublishing(createEmptyFormDefinition(), {
      title: "",
    });
    expect(result.ready).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "FORM_TITLE_REQUIRED",
      "NO_QUESTIONS",
    ]);
  });

  it("flags welcome and thank-you screen requirements", () => {
    const definition = withQuestions(
      [{ ...createQuestion("EMAIL"), title: "Email" }],
      {
        welcomeScreen: { enabled: true, title: " ", description: "" },
        thankYouScreen: { title: "", description: "" },
      },
    );
    expect(codes(definition)).toEqual([
      "WELCOME_TITLE_REQUIRED",
      "THANK_YOU_TITLE_REQUIRED",
    ]);

    const welcomeDisabled = withQuestions(
      [{ ...createQuestion("EMAIL"), title: "Email" }],
      {
        welcomeScreen: { enabled: false, title: "", description: "" },
      },
    );
    expect(codes(welcomeDisabled)).not.toContain("WELCOME_TITLE_REQUIRED");
  });

  it("flags theme contrast failures with measured ratios", () => {
    const base = withQuestions([
      { ...createQuestion("SHORT_TEXT"), title: "Name" },
    ]);
    const lowContrast = updateTheme(base, { textColor: "#ffffff" });
    const result = validateForPublishing(lowContrast, { title: "Survey" });
    expect(result.issues).toEqual([
      expect.objectContaining({ code: "THEME_CONTRAST" }),
    ]);
    expect(result.issues[0]?.message).toContain("1.00:1");
  });

  it("flags blank question titles per question with its id", () => {
    const blank = createQuestion("SHORT_TEXT");
    const titled = { ...createQuestion("EMAIL"), title: "Email" };
    const result = validateForPublishing(withQuestions([titled, blank]), {
      title: "Survey",
    });
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "QUESTION_TITLE_REQUIRED",
        questionId: blank.id,
      }),
    ]);
    expect(result.issues[0]?.message).toContain("untitled");
  });

  it("flags choice questions without any options", () => {
    const choice = createQuestion("DROPDOWN");
    if (choice.type !== "DROPDOWN") throw new Error("Expected dropdown");
    const definition = withQuestions([
      { ...choice, title: "Choose", config: { options: [], placeholder: "" } },
    ]);
    expect(codes(definition)).toEqual(["CHOICE_OPTIONS_REQUIRED"]);
  });

  it("flags blank option labels once per question", () => {
    const choice = createQuestion("MULTIPLE_CHOICE");
    if (choice.type !== "MULTIPLE_CHOICE")
      throw new Error("Expected multiple choice");
    const definition = withQuestions([
      {
        ...choice,
        title: "Pick",
        config: {
          options: [
            { id: choice.config.options[0]!.id, label: "  " },
            { id: choice.config.options[1]!.id, label: "" },
          ],
        },
      },
    ]);
    const result = validateForPublishing(definition);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "OPTION_LABEL_REQUIRED",
    ]);
    expect(result.issues[0]?.message).toContain("2 options");
  });

  it("flags duplicate option labels ignoring case and whitespace", () => {
    const choice = createQuestion("CHECKBOXES");
    if (choice.type !== "CHECKBOXES") throw new Error("Expected checkboxes");
    const definition = withQuestions([
      {
        ...choice,
        title: "Features",
        config: {
          ...choice.config,
          options: [
            { id: choice.config.options[0]!.id, label: "Team" },
            { id: choice.config.options[1]!.id, label: " team " },
          ],
        },
      },
    ]);
    expect(codes(definition)).toEqual(["DUPLICATE_OPTION_LABELS"]);
  });

  it("flags a checkbox minimum above the option count only", () => {
    const choice = createQuestion("CHECKBOXES");
    if (choice.type !== "CHECKBOXES") throw new Error("Expected checkboxes");
    const options = [
      { id: choice.config.options[0]!.id, label: "A" },
      { id: choice.config.options[1]!.id, label: "B" },
    ];
    const tooMany = withQuestions([
      {
        ...choice,
        title: "Pick",
        config: { ...choice.config, options, minSelections: 3 },
      },
    ]);
    expect(codes(tooMany)).toEqual(["MIN_SELECTIONS_EXCEEDS_OPTIONS"]);

    const exactFit = withQuestions([
      {
        ...choice,
        title: "Pick",
        config: { ...choice.config, options, minSelections: 2 },
      },
    ]);
    expect(codes(exactFit)).toEqual([]);
  });

  it("orders form-level issues before per-question issues in array order", () => {
    const first = createQuestion("SHORT_TEXT");
    const second = createQuestion("YES_NO");
    const result = validateForPublishing(withQuestions([first, second]), {
      title: "",
    });
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "FORM_TITLE_REQUIRED",
      "QUESTION_TITLE_REQUIRED",
      "QUESTION_TITLE_REQUIRED",
    ]);
    expect(result.issues.map((issue) => issue.questionId)).toEqual([
      undefined,
      first.id,
      second.id,
    ]);
  });

  it("does not mutate the definition", () => {
    const definition = withQuestions([createQuestion("MULTIPLE_CHOICE")]);
    const before = structuredClone(definition);
    validateForPublishing(definition, { title: "Survey" });
    expect(definition).toEqual(before);
  });
});

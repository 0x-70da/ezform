import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cloneFormDefinitionForDuplicate,
  createEmptyFormDefinition,
  createQuestion,
  FORM_DEFINITION_LIMITS,
  formDefinitionSchema,
  getQuestionTypeDefinition,
  InvalidFormDefinitionError,
  migrateFormDefinition,
  questionRegistry,
  questionSchema,
  questionTypeIds,
  type FormDefinition,
  type QuestionType,
} from ".";
import { CANONICAL_EMPTY_DEFINITION } from "./constants";

function withQuestions(
  questions: unknown[],
  definition: FormDefinition = createEmptyFormDefinition(),
) {
  return { ...definition, questions };
}

function questionOf(type: QuestionType, config?: unknown) {
  const question: Record<string, unknown> = { ...createQuestion(type) };
  if (config !== undefined) question.config = config;
  return question;
}

function configOf(type: QuestionType) {
  return createQuestion(type).config;
}

describe("canonical form definition", () => {
  it("matches the canonical v2 document and round-trips deterministically", () => {
    const definition = createEmptyFormDefinition();
    expect(definition).toEqual(CANONICAL_EMPTY_DEFINITION);
    expect(JSON.parse(JSON.stringify(definition))).toEqual(definition);
    expect(JSON.stringify(definition)).toBe(
      JSON.stringify(createEmptyFormDefinition()),
    );
  });

  it("keeps array order without persisting a position field", () => {
    const first = questionOf("SHORT_TEXT");
    const second = questionOf("EMAIL");
    const third = questionOf("YES_NO");
    const parsed = formDefinitionSchema.parse(
      withQuestions([first, second, third]),
    );
    expect(parsed.questions.map((question) => question.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(
      formDefinitionSchema.safeParse({
        ...withQuestions([first]),
        questions: [{ ...first, position: 0 }],
      }).success,
    ).toBe(false);
  });

  it("allows incomplete drafts: blank titles, blank options, and no questions", () => {
    const blank = questionOf("MULTIPLE_CHOICE");
    expect(formDefinitionSchema.safeParse(withQuestions([blank])).success).toBe(
      true,
    );
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("SHORT_TEXT", {
            placeholder: "",
            minLength: null,
            maxLength: null,
          }),
        ]),
      ).success,
    ).toBe(true);
  });
});

describe("question registry", () => {
  it("registers every initial type exactly once with display metadata", () => {
    expect(questionRegistry).toHaveLength(13);
    expect(questionRegistry.map((entry) => entry.type).sort()).toEqual(
      [...questionTypeIds].sort(),
    );
    expect(new Set(questionRegistry.map((entry) => entry.type)).size).toBe(13);
    for (const entry of questionRegistry) {
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  it("gives every entry a default config that passes its own schema", () => {
    for (const entry of questionRegistry) {
      expect(
        entry.configSchema.safeParse(entry.createDefaultConfig()).success,
      ).toBe(true);
      const question = createQuestion(entry.type);
      expect(questionSchema.safeParse(question).success).toBe(true);
      expect(question.type).toBe(entry.type);
    }
  });

  it("creates two blank options for every choice type", () => {
    for (const type of ["MULTIPLE_CHOICE", "CHECKBOXES", "DROPDOWN"] as const) {
      const config = configOf(type);
      if ("options" in config) {
        expect(config.options).toHaveLength(2);
        expect(config.options[0]?.label).toBe("");
        expect(config.options[0]?.id).not.toBe(config.options[1]?.id);
      }
    }
  });

  it("narrows config by the discriminated type", () => {
    const question = createQuestion("NUMBER");
    if (question.type !== "NUMBER")
      throw new Error("Expected a number question");
    expect(question.config.integer).toBe(false);
    expect(question.config.min).toBeNull();
    expect(getQuestionTypeDefinition("NUMBER").displayName).toBe("Number");
  });

  it("keeps the shared module isomorphic", () => {
    for (const file of [
      "constants.ts",
      "factories.ts",
      "index.ts",
      "migrate.ts",
      "question-registry.ts",
      "schema.ts",
      "theme.ts",
    ]) {
      const source = readFileSync(
        new URL(`./${file}`, import.meta.url),
        "utf8",
      );
      expect(source).not.toMatch(/from\s+"server-only"/);
      expect(source).not.toMatch(/from\s+"react"/);
      expect(source).not.toMatch(/from\s+"node:/);
      expect(source).not.toMatch(/drizzle/);
      expect(source).not.toMatch(/@\/server\//);
    }
  });
});

describe("form definition validation", () => {
  it("rejects unknown types, keys, and malformed versions", () => {
    const question = questionOf("SHORT_TEXT");
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...question, type: "FILE_UPLOAD" }]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...withQuestions([question]),
        extra: true,
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...withQuestions([question]),
        settings: { ...createEmptyFormDefinition().settings, extra: true },
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...question, config: { placeholder: "", extra: 1 } }]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...createEmptyFormDefinition(),
        schemaVersion: 99,
      }).success,
    ).toBe(false);
    // The strict current schema does not accept v1 documents directly;
    // they must go through migrateFormDefinition.
    expect(
      formDefinitionSchema.safeParse({
        ...createEmptyFormDefinition(),
        schemaVersion: 1,
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...createEmptyFormDefinition(),
        schemaVersion: undefined,
      }).success,
    ).toBe(false);
  });

  it("rejects wrong field types and missing required fields", () => {
    const question = questionOf("SHORT_TEXT");
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...question, required: "true" }]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...question, id: "not-a-uuid" }]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...question, config: undefined }]),
      ).success,
    ).toBe(false);
  });

  it("rejects duplicate question and option IDs", () => {
    const question = questionOf("SHORT_TEXT");
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([question, { ...question, title: "Again" }]),
      ).success,
    ).toBe(false);

    const choice = createQuestion("MULTIPLE_CHOICE");
    if (choice.type !== "MULTIPLE_CHOICE")
      throw new Error("Expected a multiple choice question");
    const duplicateOptions = [
      choice.config.options[0],
      { ...choice.config.options[1], id: choice.config.options[0]!.id },
    ];
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([{ ...choice, config: { options: duplicateOptions } }]),
      ).success,
    ).toBe(false);
  });

  it("rejects overlong text and unsupported control characters", () => {
    for (const mutation of [
      { title: "x".repeat(FORM_DEFINITION_LIMITS.questionTitle + 1) },
      {
        description: "x".repeat(FORM_DEFINITION_LIMITS.questionDescription + 1),
      },
      { title: "bad\u0001title" },
    ]) {
      expect(
        formDefinitionSchema.safeParse(
          withQuestions([{ ...questionOf("SHORT_TEXT"), ...mutation }]),
        ).success,
      ).toBe(false);
    }

    const choice = createQuestion("MULTIPLE_CHOICE");
    if (choice.type !== "MULTIPLE_CHOICE")
      throw new Error("Expected a multiple choice question");
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          {
            ...choice,
            config: {
              options: [
                {
                  id: choice.config.options[0]!.id,
                  label: "x".repeat(FORM_DEFINITION_LIMITS.optionLabel + 1),
                },
              ],
            },
          },
        ]),
      ).success,
    ).toBe(false);

    const definition = createEmptyFormDefinition();
    expect(
      formDefinitionSchema.safeParse({
        ...definition,
        welcomeScreen: {
          ...definition.welcomeScreen,
          title: "x".repeat(FORM_DEFINITION_LIMITS.screenTitle + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...definition,
        theme: {
          ...definition.theme,
          preset: "x".repeat(FORM_DEFINITION_LIMITS.themePreset + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...definition,
        theme: { ...definition.theme, primaryColor: "teal" },
      }).success,
    ).toBe(false);
  });

  it("rejects internally inconsistent bounds", () => {
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("SHORT_TEXT", {
            placeholder: "",
            minLength: 10,
            maxLength: 5,
          }),
        ]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("NUMBER", {
            placeholder: "",
            min: 10,
            max: 5,
            integer: false,
          }),
        ]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("DATE", { minDate: "2026-02-01", maxDate: "2026-01-01" }),
        ]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([questionOf("RATING", { scale: 11, style: "stars" })]),
      ).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("OPINION_SCALE", {
            min: 5,
            max: 5,
            minLabel: null,
            maxLabel: null,
          }),
        ]),
      ).success,
    ).toBe(false);
    const choice = createQuestion("CHECKBOXES");
    if (choice.type !== "CHECKBOXES")
      throw new Error("Expected a checkboxes question");
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          {
            ...choice,
            config: {
              ...choice.config,
              minSelections: 3,
              maxSelections: 2,
            },
          },
        ]),
      ).success,
    ).toBe(false);
  });

  it("enforces question, option, and serialized-size limits", () => {
    const questions = Array.from(
      { length: FORM_DEFINITION_LIMITS.questionsPerDefinition },
      () => questionOf("SHORT_TEXT"),
    );
    expect(
      formDefinitionSchema.safeParse(withQuestions(questions)).success,
    ).toBe(true);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([...questions, questionOf("YES_NO")]),
      ).success,
    ).toBe(false);

    const options = Array.from(
      { length: FORM_DEFINITION_LIMITS.optionsPerQuestion },
      () => ({ id: crypto.randomUUID(), label: "" }),
    );
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([questionOf("MULTIPLE_CHOICE", { options })]),
      ).success,
    ).toBe(true);
    expect(
      formDefinitionSchema.safeParse(
        withQuestions([
          questionOf("MULTIPLE_CHOICE", {
            options: [...options, { id: crypto.randomUUID(), label: "" }],
          }),
        ]),
      ).success,
    ).toBe(false);

    const oversized = questions.map((question) => ({
      ...question,
      description: "x".repeat(FORM_DEFINITION_LIMITS.questionDescription),
    }));
    expect(
      formDefinitionSchema.safeParse(withQuestions(oversized)).success,
    ).toBe(false);
  });
});

describe("duplicate cloning", () => {
  it("regenerates question and option IDs while preserving order and config", () => {
    const choice = createQuestion("MULTIPLE_CHOICE");
    if (choice.type !== "MULTIPLE_CHOICE")
      throw new Error("Expected a multiple choice question");
    const source = formDefinitionSchema.parse(
      withQuestions([
        { ...questionOf("SHORT_TEXT"), title: "Name", required: true },
        { ...choice, title: "Pick one" },
        { ...questionOf("RATING"), title: "Rate us" },
      ]),
    );

    const clone = cloneFormDefinitionForDuplicate(source);
    expect(clone.questions.map((question) => question.title)).toEqual([
      "Name",
      "Pick one",
      "Rate us",
    ]);
    expect(clone.questions.map((question) => question.type)).toEqual([
      "SHORT_TEXT",
      "MULTIPLE_CHOICE",
      "RATING",
    ]);
    expect(clone.questions[0]!.id).not.toBe(source.questions[0]!.id);
    expect(clone.questions[1]!.id).not.toBe(source.questions[1]!.id);
    expect(clone.questions[2]!.id).not.toBe(source.questions[2]!.id);

    const sourceChoice = source.questions[1];
    const cloneChoice = clone.questions[1];
    if (
      sourceChoice?.type !== "MULTIPLE_CHOICE" ||
      cloneChoice?.type !== "MULTIPLE_CHOICE"
    )
      throw new Error("Expected multiple choice questions");
    expect(cloneChoice.config.options.map((option) => option.label)).toEqual(
      sourceChoice.config.options.map((option) => option.label),
    );
    expect(cloneChoice.config.options.map((option) => option.id)).not.toEqual(
      sourceChoice.config.options.map((option) => option.id),
    );
  });
});

describe("definition migration", () => {
  it("returns the current shape for v2", () => {
    const definition = createEmptyFormDefinition();
    expect(migrateFormDefinition(definition)).toEqual(definition);
    expect(migrateFormDefinition(JSON.stringify(definition))).toEqual(
      definition,
    );
  });

  it("migrates v1 documents, preserving colors and defaulting new theme fields", () => {
    const v1 = {
      schemaVersion: 1,
      settings: {
        layout: "classic",
        showProgress: false,
        allowBackNavigation: false,
      },
      theme: {
        preset: "default",
        primaryColor: "#123456",
        backgroundColor: "#fafafa",
        textColor: "#111827",
      },
      welcomeScreen: { enabled: true, title: "Hi", description: "" },
      questions: [],
      thankYouScreen: { title: "Bye", description: "" },
    };
    const before = structuredClone(v1);
    const migrated = migrateFormDefinition(v1);
    expect(v1).toEqual(before);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.settings.layout).toBe("classic");
    expect(migrated.theme.preset).toBe("light");
    expect(migrated.theme.primaryColor).toBe("#123456");
    expect(migrated.theme.backgroundColor).toBe("#fafafa");
    expect(migrated.theme.textColor).toBe("#111827");
    expect(migrated.theme.secondaryColor).toBe("#c2410c");
    expect(migrated.theme.fontFamily).toBe("system");
    expect(migrated.theme.fontScale).toBe("standard");
    expect(migrated.theme.buttonStyle).toBe("solid");
    expect(migrated.theme.borderRadius).toBe("medium");
    expect(migrated.theme.inputStyle).toBe("outline");
    expect(migrated.theme.progressStyle).toBe("bar");
    expect(formDefinitionSchema.safeParse(migrated).success).toBe(true);

    const unknownPreset = migrateFormDefinition({
      ...v1,
      theme: { ...v1.theme, preset: "brand-x" },
    });
    expect(unknownPreset.theme.preset).toBe("custom");
  });

  it("rejects missing, unsupported, malformed, and invalid definitions", () => {
    expect(() => migrateFormDefinition(null)).toThrow(
      InvalidFormDefinitionError,
    );
    expect(() => migrateFormDefinition("{")).toThrow(
      InvalidFormDefinitionError,
    );
    expect(() =>
      migrateFormDefinition({
        ...createEmptyFormDefinition(),
        schemaVersion: 3,
      }),
    ).toThrow(InvalidFormDefinitionError);
    expect(() =>
      migrateFormDefinition({
        ...createEmptyFormDefinition(),
        schemaVersion: 0,
      }),
    ).toThrow(InvalidFormDefinitionError);
    expect(() => migrateFormDefinition([])).toThrow(InvalidFormDefinitionError);
  });
});

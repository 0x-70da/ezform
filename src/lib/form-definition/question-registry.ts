import { z } from "zod";
import { FORM_DEFINITION_LIMITS } from "./constants";

export const questionTypeIds = [
  "SHORT_TEXT",
  "LONG_TEXT",
  "MULTIPLE_CHOICE",
  "CHECKBOXES",
  "DROPDOWN",
  "EMAIL",
  "NUMBER",
  "PHONE",
  "URL",
  "DATE",
  "RATING",
  "OPINION_SCALE",
  "YES_NO",
] as const;

export type QuestionType = (typeof questionTypeIds)[number];

function hasUnsupportedControlCharacters(value: string) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    );
  });
}

function boundedText(max: number) {
  return z
    .string()
    .max(max)
    .refine((value) => !hasUnsupportedControlCharacters(value), {
      message: "Text contains unsupported characters.",
    });
}

const questionTitleSchema = boundedText(FORM_DEFINITION_LIMITS.questionTitle);
const questionDescriptionSchema = boundedText(
  FORM_DEFINITION_LIMITS.questionDescription,
);
const optionLabelSchema = boundedText(FORM_DEFINITION_LIMITS.optionLabel);
const placeholderSchema = boundedText(FORM_DEFINITION_LIMITS.placeholder);
const screenTitleSchema = boundedText(FORM_DEFINITION_LIMITS.screenTitle);
const screenDescriptionSchema = boundedText(
  FORM_DEFINITION_LIMITS.screenDescription,
);
const themePresetSchema = boundedText(FORM_DEFINITION_LIMITS.themePreset).min(
  1,
);
const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a #RRGGBB color value.");

// v2 theme preset values (strict enum for validated definitions)
export const themePresetV2Values = [
  "light",
  "dark",
  "minimal",
  "modern",
  "professional",
  "custom",
] as const;

export type ThemePresetV2 = (typeof themePresetV2Values)[number];

const optionSchema = z.strictObject({
  id: z.uuid(),
  label: optionLabelSchema,
});

export type QuestionOption = z.infer<typeof optionSchema>;

function addDuplicateIdIssues(
  ids: readonly string[],
  context: z.RefinementCtx,
) {
  const seen = new Set<string>();
  ids.forEach((id, index) => {
    if (seen.has(id)) {
      context.addIssue({
        code: "custom",
        path: [index, "id"],
        message: "IDs must be unique.",
      });
    }
    seen.add(id);
  });
}

const optionsSchema = z
  .array(optionSchema)
  .max(
    FORM_DEFINITION_LIMITS.optionsPerQuestion,
    `Questions can have at most ${FORM_DEFINITION_LIMITS.optionsPerQuestion} options.`,
  )
  .superRefine((options, context) =>
    addDuplicateIdIssues(
      options.map((option) => option.id),
      context,
    ),
  );

const textConfigSchema = z
  .strictObject({
    placeholder: placeholderSchema,
    minLength: z.int().min(0).nullable(),
    maxLength: z.int().min(0).nullable(),
  })
  .superRefine((config, context) => {
    if (
      config.minLength !== null &&
      config.maxLength !== null &&
      config.minLength > config.maxLength
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxLength"],
        message: "Maximum length must be greater than or equal to the minimum.",
      });
    }
  });

const shortTextConfigSchema = textConfigSchema;
const longTextConfigSchema = textConfigSchema;

const multipleChoiceConfigSchema = z.strictObject({
  options: optionsSchema,
});

const checkboxesConfigSchema = z
  .strictObject({
    options: optionsSchema,
    minSelections: z.int().min(0).nullable(),
    maxSelections: z.int().min(0).nullable(),
  })
  .superRefine((config, context) => {
    if (
      config.minSelections !== null &&
      config.maxSelections !== null &&
      config.minSelections > config.maxSelections
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxSelections"],
        message:
          "Maximum selections must be greater than or equal to the minimum.",
      });
    }
  });

const dropdownConfigSchema = z.strictObject({
  options: optionsSchema,
  placeholder: placeholderSchema,
});

const emailConfigSchema = z.strictObject({ placeholder: placeholderSchema });
const phoneConfigSchema = z.strictObject({ placeholder: placeholderSchema });
const urlConfigSchema = z.strictObject({ placeholder: placeholderSchema });

const numberConfigSchema = z
  .strictObject({
    placeholder: placeholderSchema,
    min: z.number().finite().nullable(),
    max: z.number().finite().nullable(),
    integer: z.boolean(),
  })
  .superRefine((config, context) => {
    if (config.min !== null && config.max !== null && config.min > config.max) {
      context.addIssue({
        code: "custom",
        path: ["max"],
        message: "Maximum must be greater than or equal to the minimum.",
      });
    }
  });

const dateConfigSchema = z
  .strictObject({
    minDate: z.iso.date().nullable(),
    maxDate: z.iso.date().nullable(),
  })
  .superRefine((config, context) => {
    if (
      config.minDate !== null &&
      config.maxDate !== null &&
      config.minDate > config.maxDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxDate"],
        message: "Maximum date must be on or after the minimum date.",
      });
    }
  });

const ratingConfigSchema = z.strictObject({
  scale: z.int().min(1).max(10),
  style: z.enum(["stars", "numbers"]),
});

const opinionScaleConfigSchema = z
  .strictObject({
    min: z.int().min(1).max(10),
    max: z.int().min(1).max(10),
    minLabel: boundedText(FORM_DEFINITION_LIMITS.optionLabel).nullable(),
    maxLabel: boundedText(FORM_DEFINITION_LIMITS.optionLabel).nullable(),
  })
  .superRefine((config, context) => {
    if (config.min >= config.max) {
      context.addIssue({
        code: "custom",
        path: ["max"],
        message: "Maximum must be greater than the minimum.",
      });
    }
  });

const yesNoConfigSchema = z.strictObject({});

const questionBaseShape = {
  id: z.uuid(),
  title: questionTitleSchema,
  description: questionDescriptionSchema,
  required: z.boolean(),
};

const shortTextQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("SHORT_TEXT"),
  config: shortTextConfigSchema,
});

const longTextQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("LONG_TEXT"),
  config: longTextConfigSchema,
});

const multipleChoiceQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("MULTIPLE_CHOICE"),
  config: multipleChoiceConfigSchema,
});

const checkboxesQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("CHECKBOXES"),
  config: checkboxesConfigSchema,
});

const dropdownQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("DROPDOWN"),
  config: dropdownConfigSchema,
});

const emailQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("EMAIL"),
  config: emailConfigSchema,
});

const numberQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("NUMBER"),
  config: numberConfigSchema,
});

const phoneQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("PHONE"),
  config: phoneConfigSchema,
});

const urlQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("URL"),
  config: urlConfigSchema,
});

const dateQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("DATE"),
  config: dateConfigSchema,
});

const ratingQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("RATING"),
  config: ratingConfigSchema,
});

const opinionScaleQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("OPINION_SCALE"),
  config: opinionScaleConfigSchema,
});

const yesNoQuestionSchema = z.strictObject({
  ...questionBaseShape,
  type: z.literal("YES_NO"),
  config: yesNoConfigSchema,
});

export type QuestionTypeDefinition = {
  type: QuestionType;
  displayName: string;
  description: string;
  configSchema: z.ZodType;
  createDefaultConfig: () => unknown;
  schema: z.ZodType;
};

type QuestionSchemaEntry = Pick<QuestionTypeDefinition, "schema">;

function defineQuestionType<
  const Type extends QuestionType,
  Schema extends z.ZodType,
>(
  entry: Omit<QuestionTypeDefinition, "type" | "schema"> & {
    type: Type;
    schema: Schema;
  },
) {
  return entry;
}

function createOption() {
  return { id: crypto.randomUUID(), label: "" };
}

export const questionRegistry = [
  defineQuestionType({
    type: "SHORT_TEXT",
    displayName: "Short text",
    description: "A single-line text answer.",
    configSchema: shortTextConfigSchema,
    createDefaultConfig: () => ({
      placeholder: "",
      minLength: null,
      maxLength: null,
    }),
    schema: shortTextQuestionSchema,
  }),
  defineQuestionType({
    type: "LONG_TEXT",
    displayName: "Long text",
    description: "A multi-line text answer.",
    configSchema: longTextConfigSchema,
    createDefaultConfig: () => ({
      placeholder: "",
      minLength: null,
      maxLength: null,
    }),
    schema: longTextQuestionSchema,
  }),
  defineQuestionType({
    type: "MULTIPLE_CHOICE",
    displayName: "Multiple choice",
    description: "Choose one option from a list.",
    configSchema: multipleChoiceConfigSchema,
    createDefaultConfig: () => ({
      options: [createOption(), createOption()],
    }),
    schema: multipleChoiceQuestionSchema,
  }),
  defineQuestionType({
    type: "CHECKBOXES",
    displayName: "Checkboxes",
    description: "Choose one or more options from a list.",
    configSchema: checkboxesConfigSchema,
    createDefaultConfig: () => ({
      options: [createOption(), createOption()],
      minSelections: null,
      maxSelections: null,
    }),
    schema: checkboxesQuestionSchema,
  }),
  defineQuestionType({
    type: "DROPDOWN",
    displayName: "Dropdown",
    description: "Choose one option from a compact list.",
    configSchema: dropdownConfigSchema,
    createDefaultConfig: () => ({
      options: [createOption(), createOption()],
      placeholder: "",
    }),
    schema: dropdownQuestionSchema,
  }),
  defineQuestionType({
    type: "EMAIL",
    displayName: "Email",
    description: "An email address answer.",
    configSchema: emailConfigSchema,
    createDefaultConfig: () => ({ placeholder: "" }),
    schema: emailQuestionSchema,
  }),
  defineQuestionType({
    type: "NUMBER",
    displayName: "Number",
    description: "A numeric answer.",
    configSchema: numberConfigSchema,
    createDefaultConfig: () => ({
      placeholder: "",
      min: null,
      max: null,
      integer: false,
    }),
    schema: numberQuestionSchema,
  }),
  defineQuestionType({
    type: "PHONE",
    displayName: "Phone",
    description: "A phone number answer.",
    configSchema: phoneConfigSchema,
    createDefaultConfig: () => ({ placeholder: "" }),
    schema: phoneQuestionSchema,
  }),
  defineQuestionType({
    type: "URL",
    displayName: "URL",
    description: "A web address answer.",
    configSchema: urlConfigSchema,
    createDefaultConfig: () => ({ placeholder: "" }),
    schema: urlQuestionSchema,
  }),
  defineQuestionType({
    type: "DATE",
    displayName: "Date",
    description: "A calendar date answer.",
    configSchema: dateConfigSchema,
    createDefaultConfig: () => ({ minDate: null, maxDate: null }),
    schema: dateQuestionSchema,
  }),
  defineQuestionType({
    type: "RATING",
    displayName: "Rating",
    description: "A rating on a fixed scale.",
    configSchema: ratingConfigSchema,
    createDefaultConfig: () => ({ scale: 5, style: "stars" }),
    schema: ratingQuestionSchema,
  }),
  defineQuestionType({
    type: "OPINION_SCALE",
    displayName: "Opinion scale",
    description: "A rating with labeled endpoints.",
    configSchema: opinionScaleConfigSchema,
    createDefaultConfig: () => ({
      min: 1,
      max: 5,
      minLabel: null,
      maxLabel: null,
    }),
    schema: opinionScaleQuestionSchema,
  }),
  defineQuestionType({
    type: "YES_NO",
    displayName: "Yes / no",
    description: "A yes or no answer.",
    configSchema: yesNoConfigSchema,
    createDefaultConfig: () => ({}),
    schema: yesNoQuestionSchema,
  }),
] as const;

type QuestionSchemaTuple<T extends readonly QuestionSchemaEntry[]> = {
  readonly [Index in keyof T]: T[Index]["schema"];
};

function toQuestionSchemaTuple<
  const T extends readonly [QuestionSchemaEntry, ...QuestionSchemaEntry[]],
>(entries: T): QuestionSchemaTuple<T> {
  return entries.map((entry) => entry.schema) as QuestionSchemaTuple<T>;
}

export const questionSchema = z.discriminatedUnion(
  "type",
  toQuestionSchemaTuple(questionRegistry),
);

export type QuestionDefinition = z.infer<typeof questionSchema>;

export type QuestionConfig<Type extends QuestionType> = Extract<
  QuestionDefinition,
  { type: Type }
>["config"];

export function getQuestionTypeDefinition(type: QuestionType) {
  const entry = questionRegistry.find((candidate) => candidate.type === type);
  if (!entry) throw new Error(`Unknown question type: ${type}`);
  return entry;
}

export {
  optionLabelSchema,
  optionSchema,
  questionDescriptionSchema,
  questionTitleSchema,
  screenDescriptionSchema,
  screenTitleSchema,
  themePresetSchema,
  colorSchema,
};

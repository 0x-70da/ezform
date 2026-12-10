import { z } from "zod";
import { CURRENT_SCHEMA_VERSION, FORM_DEFINITION_LIMITS } from "./constants";
import {
  colorSchema,
  questionDescriptionSchema,
  questionSchema,
  questionTitleSchema,
  screenDescriptionSchema,
  screenTitleSchema,
  themePresetSchema,
} from "./question-registry";

const settingsSchema = z.strictObject({
  layout: z.enum(["conversational", "classic"]),
  showProgress: z.boolean(),
  allowBackNavigation: z.boolean(),
});

const themeSchema = z.strictObject({
  preset: themePresetSchema,
  primaryColor: colorSchema,
  backgroundColor: colorSchema,
  textColor: colorSchema,
});

const screenSchema = z.strictObject({
  title: screenTitleSchema,
  description: screenDescriptionSchema,
});

const welcomeScreenSchema = z.strictObject({
  enabled: z.boolean(),
  title: screenTitleSchema,
  description: screenDescriptionSchema,
});

export const formDefinitionSchema = z
  .strictObject({
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    settings: settingsSchema,
    theme: themeSchema,
    welcomeScreen: welcomeScreenSchema,
    questions: z
      .array(questionSchema)
      .max(
        FORM_DEFINITION_LIMITS.questionsPerDefinition,
        `A form can have at most ${FORM_DEFINITION_LIMITS.questionsPerDefinition} questions.`,
      ),
    thankYouScreen: screenSchema,
  })
  .superRefine((definition, context) => {
    const seen = new Set<string>();
    definition.questions.forEach((question, index) => {
      if (seen.has(question.id)) {
        context.addIssue({
          code: "custom",
          path: ["questions", index, "id"],
          message: "Question IDs must be unique.",
        });
      }
      seen.add(question.id);
    });

    const serializedBytes = new TextEncoder().encode(
      JSON.stringify(definition),
    ).byteLength;
    if (serializedBytes > FORM_DEFINITION_LIMITS.serializedBytes) {
      context.addIssue({
        code: "custom",
        path: [],
        message: `Form definitions must be ${FORM_DEFINITION_LIMITS.serializedBytes} bytes or fewer.`,
      });
    }
  });

export type FormDefinition = z.infer<typeof formDefinitionSchema>;
export type FormDefinitionSettings = FormDefinition["settings"];
export type FormDefinitionTheme = FormDefinition["theme"];
export type FormDefinitionScreen = FormDefinition["welcomeScreen"];
export type FormDefinitionThankYouScreen = FormDefinition["thankYouScreen"];

export {
  questionDescriptionSchema,
  questionTitleSchema,
  screenDescriptionSchema,
  screenTitleSchema,
};

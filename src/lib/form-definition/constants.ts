import type { FormDefinition } from "./schema";
import { themePresetDefinitions } from "./theme";

export const CURRENT_SCHEMA_VERSION = 2 as const;

export const FORM_DEFINITION_LIMITS = {
  questionsPerDefinition: 200,
  optionsPerQuestion: 100,
  serializedBytes: 256 * 1024,
  questionTitle: 300,
  questionDescription: 2_000,
  optionLabel: 200,
  placeholder: 200,
  screenTitle: 200,
  screenDescription: 1_000,
  themePreset: 50,
} as const;

/**
 * The canonical v2 definition. The migration's JSONB default must stay
 * semantically identical to this value; tests compare both representations.
 */
export const CANONICAL_EMPTY_DEFINITION: FormDefinition = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  settings: {
    layout: "conversational",
    showProgress: true,
    allowBackNavigation: true,
  },
  theme: themePresetDefinitions.light,
  welcomeScreen: { enabled: false, title: "", description: "" },
  questions: [],
  thankYouScreen: { title: "Thank you", description: "" },
};

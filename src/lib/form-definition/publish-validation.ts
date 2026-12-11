import type { FormDefinition } from "./schema";
import { getThemeContrastIssues } from "./theme";

export type PublishIssueCode =
  | "FORM_TITLE_REQUIRED"
  | "NO_QUESTIONS"
  | "WELCOME_TITLE_REQUIRED"
  | "THANK_YOU_TITLE_REQUIRED"
  | "THEME_CONTRAST"
  | "QUESTION_TITLE_REQUIRED"
  | "CHOICE_OPTIONS_REQUIRED"
  | "OPTION_LABEL_REQUIRED"
  | "DUPLICATE_OPTION_LABELS"
  | "MIN_SELECTIONS_EXCEEDS_OPTIONS";

export type PublishIssue = {
  code: PublishIssueCode;
  message: string;
  questionId?: string;
};

export type PublishReadiness = {
  ready: boolean;
  issues: PublishIssue[];
};

const CHOICE_TYPES = new Set(["MULTIPLE_CHOICE", "CHECKBOXES", "DROPDOWN"]);

function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

function questionLabel(title: string): string {
  return isBlank(title) ? "An untitled question" : `"${title.trim()}"`;
}

/**
 * Checks whether a draft definition is complete enough to publish.
 *
 * This is intentionally stricter than the draft schema, which allows
 * half-written questions so autosave never rejects in-progress edits.
 * Publishing (MVP-16) must gate on this function's result so builder,
 * preview, and publish agree on what "ready" means.
 */
export function validateForPublishing(
  definition: FormDefinition,
  meta?: { title: string },
): PublishReadiness {
  const issues: PublishIssue[] = [];

  if (meta && isBlank(meta.title)) {
    issues.push({
      code: "FORM_TITLE_REQUIRED",
      message: "The form needs a title before it can be published.",
    });
  }

  if (definition.questions.length === 0) {
    issues.push({
      code: "NO_QUESTIONS",
      message: "Add at least one question before publishing.",
    });
  }

  if (
    definition.welcomeScreen.enabled &&
    isBlank(definition.welcomeScreen.title)
  ) {
    issues.push({
      code: "WELCOME_TITLE_REQUIRED",
      message: "The welcome screen is enabled but has no title.",
    });
  }

  if (isBlank(definition.thankYouScreen.title)) {
    issues.push({
      code: "THANK_YOU_TITLE_REQUIRED",
      message: "The thank-you screen needs a title.",
    });
  }

  for (const contrast of getThemeContrastIssues(definition.theme)) {
    const label =
      contrast.field === "textColor"
        ? "Text color"
        : contrast.field === "primaryColor"
          ? "Primary color"
          : "Secondary color";
    issues.push({
      code: "THEME_CONTRAST",
      message: `${label} contrast is ${contrast.ratio.toFixed(2)}:1 on the background (needs ${contrast.minimum}:1 or higher).`,
    });
  }

  for (const question of definition.questions) {
    const label = questionLabel(question.title);

    if (isBlank(question.title)) {
      issues.push({
        code: "QUESTION_TITLE_REQUIRED",
        message: `${label} needs a question title.`,
        questionId: question.id,
      });
    }

    if (CHOICE_TYPES.has(question.type) && "options" in question.config) {
      const options = question.config.options;

      if (options.length === 0) {
        issues.push({
          code: "CHOICE_OPTIONS_REQUIRED",
          message: `${label} needs at least one answer option.`,
          questionId: question.id,
        });
      } else {
        const blankCount = options.filter((option) =>
          isBlank(option.label),
        ).length;
        if (blankCount > 0) {
          issues.push({
            code: "OPTION_LABEL_REQUIRED",
            message: `${label} has ${blankCount} option${blankCount === 1 ? "" : "s"} without a label.`,
            questionId: question.id,
          });
        }

        const seen = new Set<string>();
        let hasDuplicate = false;
        for (const option of options) {
          const normalized = option.label.trim().toLowerCase();
          if (normalized && seen.has(normalized)) {
            hasDuplicate = true;
            break;
          }
          seen.add(normalized);
        }
        if (hasDuplicate) {
          issues.push({
            code: "DUPLICATE_OPTION_LABELS",
            message: `${label} has duplicate option labels.`,
            questionId: question.id,
          });
        }
      }

      if (
        question.type === "CHECKBOXES" &&
        question.config.minSelections !== null &&
        question.config.minSelections > options.length
      ) {
        issues.push({
          code: "MIN_SELECTIONS_EXCEEDS_OPTIONS",
          message: `${label} requires at least ${question.config.minSelections} selections but only has ${options.length} options.`,
          questionId: question.id,
        });
      }
    }
  }

  return { ready: issues.length === 0, issues };
}

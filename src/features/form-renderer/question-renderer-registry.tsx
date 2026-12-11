import type { CSSProperties, FC } from "react";
import { Star } from "lucide-react";
import {
  getThemeBorderRadius,
  type FormDefinition,
  type QuestionDefinition,
  type QuestionType,
} from "@/lib/form-definition";

type Theme = FormDefinition["theme"];

type PreviewControlProps<Q extends QuestionDefinition = QuestionDefinition> = {
  question: Q;
  theme: Theme;
};

type PreviewRegistry = {
  [K in QuestionType]: FC<
    PreviewControlProps<Extract<QuestionDefinition, { type: K }>>
  >;
};

function optionLabel(question: QuestionDefinition): string {
  return question.title.trim() || "Untitled question";
}

function textInputStyle(theme: Theme): CSSProperties {
  const radius = getThemeBorderRadius(theme.borderRadius);
  return {
    backgroundColor:
      theme.inputStyle === "filled" ? `${theme.primaryColor}14` : "transparent",
    border: `1px solid ${theme.inputStyle === "underline" ? "transparent" : theme.primaryColor}`,
    borderBottom:
      theme.inputStyle === "underline"
        ? `2px solid ${theme.primaryColor}`
        : undefined,
    borderRadius: theme.inputStyle === "underline" ? "0" : radius,
    color: theme.textColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    padding: "0.5rem 0.75rem",
    width: "100%",
  };
}

function outlineButtonStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: "transparent",
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.primaryColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    padding: "0.5rem 1rem",
  };
}

function TextControl({
  question,
  theme,
  inputType,
  placeholder,
  multiline = false,
}: {
  question: QuestionDefinition;
  theme: Theme;
  inputType?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  const label = optionLabel(question);
  if (multiline) {
    return (
      <textarea
        disabled
        rows={4}
        placeholder={placeholder ?? ""}
        aria-label={label}
        style={textInputStyle(theme)}
      />
    );
  }
  return (
    <input
      disabled
      type={inputType}
      placeholder={placeholder ?? ""}
      aria-label={label}
      style={textInputStyle(theme)}
    />
  );
}

const ShortTextPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "SHORT_TEXT" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    placeholder={question.config.placeholder}
  />
);

const LongTextPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "LONG_TEXT" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    placeholder={question.config.placeholder}
    multiline
  />
);

function ChoiceControl({
  question,
  theme,
  inputType,
}: {
  question: Extract<
    QuestionDefinition,
    { type: "MULTIPLE_CHOICE" | "CHECKBOXES" }
  >;
  theme: Theme;
  inputType: "radio" | "checkbox";
}) {
  const headingId = `${question.id}-title`;
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
    >
      {question.config.options.map((option) => (
        <label
          key={option.id}
          className="flex min-h-11 cursor-not-allowed items-center gap-3"
        >
          <input
            type={inputType}
            disabled
            name={question.id}
            value={option.id}
            className="size-4 shrink-0"
            style={{ accentColor: theme.primaryColor }}
          />
          <span>{option.label || "Option"}</span>
        </label>
      ))}
    </div>
  );
}

const MultipleChoicePreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "MULTIPLE_CHOICE" }>>
> = ({ question, theme }) => (
  <ChoiceControl question={question} theme={theme} inputType="radio" />
);

const CheckboxesPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "CHECKBOXES" }>>
> = ({ question, theme }) => (
  <ChoiceControl question={question} theme={theme} inputType="checkbox" />
);

const DropdownPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "DROPDOWN" }>>
> = ({ question, theme }) => (
  <select
    disabled
    aria-label={optionLabel(question)}
    style={textInputStyle(theme)}
    defaultValue=""
  >
    <option value="" disabled>
      {question.config.placeholder || "Choose an option"}
    </option>
    {question.config.options.map((option) => (
      <option key={option.id} value={option.id}>
        {option.label || "Option"}
      </option>
    ))}
  </select>
);

const EmailPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "EMAIL" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    inputType="email"
    placeholder={question.config.placeholder}
  />
);

const NumberPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "NUMBER" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    inputType="number"
    placeholder={question.config.placeholder}
  />
);

const PhonePreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "PHONE" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    inputType="tel"
    placeholder={question.config.placeholder}
  />
);

const UrlPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "URL" }>>
> = ({ question, theme }) => (
  <TextControl
    question={question}
    theme={theme}
    inputType="url"
    placeholder={question.config.placeholder}
  />
);

const DatePreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "DATE" }>>
> = ({ question, theme }) => (
  <TextControl question={question} theme={theme} inputType="date" />
);

const RatingPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "RATING" }>>
> = ({ question, theme }) => {
  const values = Array.from({ length: question.config.scale }, (_, i) => i + 1);
  return (
    <div
      role="group"
      aria-label={optionLabel(question)}
      className="flex flex-wrap gap-2"
    >
      {values.map((value) =>
        question.config.style === "stars" ? (
          <button
            key={value}
            type="button"
            disabled
            aria-label={`Rate ${value}`}
            style={outlineButtonStyle(theme)}
            className="inline-flex size-10 items-center justify-center"
          >
            <Star aria-hidden="true" className="size-5" />
          </button>
        ) : (
          <button
            key={value}
            type="button"
            disabled
            aria-label={`Rate ${value}`}
            style={outlineButtonStyle(theme)}
            className="size-10"
          >
            {value}
          </button>
        ),
      )}
    </div>
  );
};

const OpinionScalePreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "OPINION_SCALE" }>>
> = ({ question, theme }) => {
  const values: number[] = [];
  for (
    let value = question.config.min;
    value <= question.config.max;
    value += 1
  )
    values.push(value);
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={optionLabel(question)}
        className="flex flex-wrap gap-2"
      >
        {values.map((value) => (
          <button
            key={value}
            type="button"
            disabled
            aria-label={`Rate ${value}`}
            style={outlineButtonStyle(theme)}
            className="size-10"
          >
            {value}
          </button>
        ))}
      </div>
      {(question.config.minLabel || question.config.maxLabel) && (
        <div className="flex justify-between text-sm opacity-80">
          <span>{question.config.minLabel ?? ""}</span>
          <span>{question.config.maxLabel ?? ""}</span>
        </div>
      )}
    </div>
  );
};

const YesNoPreview: FC<
  PreviewControlProps<Extract<QuestionDefinition, { type: "YES_NO" }>>
> = ({ question, theme }) => (
  <div
    role="group"
    aria-label={optionLabel(question)}
    className="flex flex-wrap gap-2"
  >
    {["Yes", "No"].map((label) => (
      <button
        key={label}
        type="button"
        disabled
        style={outlineButtonStyle(theme)}
        className="min-h-11 px-5"
      >
        {label}
      </button>
    ))}
  </div>
);

/**
 * Read-only respondent-style controls keyed by question type. MVP-13 extends
 * this registry with interactive/public modes; builder editors stay separate.
 */
export const questionPreviewRegistry: PreviewRegistry = {
  SHORT_TEXT: ShortTextPreview,
  LONG_TEXT: LongTextPreview,
  MULTIPLE_CHOICE: MultipleChoicePreview,
  CHECKBOXES: CheckboxesPreview,
  DROPDOWN: DropdownPreview,
  EMAIL: EmailPreview,
  NUMBER: NumberPreview,
  PHONE: PhonePreview,
  URL: UrlPreview,
  DATE: DatePreview,
  RATING: RatingPreview,
  OPINION_SCALE: OpinionScalePreview,
  YES_NO: YesNoPreview,
};

export function PreviewQuestionControl({
  question,
  theme,
}: {
  question: QuestionDefinition;
  theme: Theme;
}) {
  const Control = questionPreviewRegistry[question.type] as FC<
    PreviewControlProps<QuestionDefinition>
  >;
  return <Control question={question} theme={theme} />;
}

/**
 * A question section: title (with required marker), description, and the
 * read-only control. Titles are plain text, never HTML.
 */
export function PreviewQuestion({
  question,
  theme,
  headingLevel = 3,
}: {
  question: QuestionDefinition;
  theme: Theme;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const headingId = `${question.id}-title`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div>
        <Heading
          id={headingId}
          className="text-base font-semibold text-balance"
        >
          {question.title.trim() || "Untitled question"}
          {question.required ? (
            <>
              {" "}
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
              <span className="sr-only">(required)</span>
            </>
          ) : null}
        </Heading>
        {question.description ? (
          <p className="mt-1 text-sm whitespace-pre-wrap opacity-80">
            {question.description}
          </p>
        ) : null}
      </div>
      <PreviewQuestionControl question={question} theme={theme} />
    </section>
  );
}

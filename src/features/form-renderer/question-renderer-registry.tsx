import type { CSSProperties, FC, ReactNode } from "react";
import { Star } from "lucide-react";
import {
  getThemeBorderRadius,
  type AnswerValue,
  type FormDefinition,
  type QuestionDefinition,
  type QuestionType,
} from "@/lib/form-definition";
import { getCardStyle } from "./theme-styles";

type Theme = FormDefinition["theme"];

export type RendererMode = "preview" | "interactive";

export type QuestionControlProps<
  Q extends QuestionDefinition = QuestionDefinition,
> = {
  question: Q;
  theme: Theme;
  mode: RendererMode;
  value: AnswerValue | undefined;
  onChange?: (value: AnswerValue) => void;
  invalid?: boolean;
  controlId: string;
};

type QuestionComponent<Q extends QuestionDefinition> = FC<
  QuestionControlProps<Q>
>;

type RendererRegistry = {
  [K in QuestionType]: QuestionComponent<
    Extract<QuestionDefinition, { type: K }>
  >;
};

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

function outlineButtonStyle(theme: Theme, selected: boolean): CSSProperties {
  return {
    backgroundColor: selected ? theme.primaryColor : "transparent",
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: selected ? theme.backgroundColor : theme.primaryColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    padding: "0.5rem 1rem",
  };
}

function TextControl({
  question,
  theme,
  mode,
  value,
  onChange,
  invalid,
  controlId,
  inputType,
  placeholder,
  multiline = false,
}: QuestionControlProps & {
  inputType?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  const disabled = mode === "preview";
  const common = {
    id: controlId,
    disabled,
    placeholder: placeholder ?? "",
    "aria-labelledby": `${question.id}-title`,
    "aria-invalid": invalid || undefined,
    style: textInputStyle(theme),
  } as const;
  if (multiline) {
    return (
      <textarea
        {...common}
        rows={4}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange?.(event.currentTarget.value)}
      />
    );
  }
  return (
    <input
      {...common}
      type={inputType}
      value={typeof value === "string" ? value : ""}
      onChange={(event) => onChange?.(event.currentTarget.value)}
    />
  );
}

const ShortTextControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "SHORT_TEXT" }>
> = (props) => (
  <TextControl {...props} placeholder={props.question.config.placeholder} />
);

const LongTextControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "LONG_TEXT" }>
> = (props) => (
  <TextControl
    {...props}
    placeholder={props.question.config.placeholder}
    multiline
  />
);

function ChoiceControl({
  question,
  theme,
  mode,
  value,
  onChange,
  controlId,
  inputType,
}: QuestionControlProps<
  Extract<QuestionDefinition, { type: "MULTIPLE_CHOICE" | "CHECKBOXES" }>
> & { inputType: "radio" | "checkbox" }) {
  const disabled = mode === "preview";
  const headingId = `${question.id}-title`;
  const selections = Array.isArray(value) ? value : [];
  return (
    <div
      id={controlId}
      tabIndex={-1}
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2 outline-none"
    >
      {question.config.options.map((option) => {
        const checked =
          inputType === "radio"
            ? value === option.id
            : selections.includes(option.id);
        return (
          <label
            key={option.id}
            className={`flex min-h-11 items-center gap-3 ${
              disabled ? "cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            <input
              type={inputType}
              disabled={disabled}
              name={question.id}
              value={option.id}
              checked={checked}
              onChange={() => {
                if (inputType === "radio") {
                  onChange?.(option.id);
                } else {
                  onChange?.(
                    checked
                      ? selections.filter((id) => id !== option.id)
                      : [...selections, option.id],
                  );
                }
              }}
              className="size-4 shrink-0"
              style={{ accentColor: theme.primaryColor }}
            />
            <span>{option.label || "Option"}</span>
          </label>
        );
      })}
    </div>
  );
}

const MultipleChoiceControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "MULTIPLE_CHOICE" }>
> = (props) => <ChoiceControl {...props} inputType="radio" />;

const CheckboxesControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "CHECKBOXES" }>
> = (props) => <ChoiceControl {...props} inputType="checkbox" />;

const DropdownControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "DROPDOWN" }>
> = ({ question, theme, mode, value, onChange, invalid, controlId }) => (
  <select
    id={controlId}
    disabled={mode === "preview"}
    aria-labelledby={question.id + "-title"}
    aria-invalid={invalid || undefined}
    style={textInputStyle(theme)}
    value={typeof value === "string" ? value : ""}
    onChange={(event) => onChange?.(event.currentTarget.value)}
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

const EmailControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "EMAIL" }>
> = (props) => (
  <TextControl
    {...props}
    inputType="email"
    placeholder={props.question.config.placeholder}
  />
);

const NumberControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "NUMBER" }>
> = ({ question, theme, mode, value, onChange, invalid, controlId }) => (
  <input
    id={controlId}
    disabled={mode === "preview"}
    type="number"
    inputMode="decimal"
    placeholder={question.config.placeholder}
    aria-labelledby={question.id + "-title"}
    aria-invalid={invalid || undefined}
    style={textInputStyle(theme)}
    value={typeof value === "number" ? String(value) : ""}
    onChange={(event) => {
      const raw = event.currentTarget.value;
      onChange?.(raw.trim() === "" ? null : Number(raw));
    }}
  />
);

const PhoneControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "PHONE" }>
> = (props) => (
  <TextControl
    {...props}
    inputType="tel"
    placeholder={props.question.config.placeholder}
  />
);

const UrlControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "URL" }>
> = (props) => (
  <TextControl
    {...props}
    inputType="url"
    placeholder={props.question.config.placeholder}
  />
);

const DateControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "DATE" }>
> = (props) => <TextControl {...props} inputType="date" />;

function NumericButtons({
  question,
  theme,
  mode,
  value,
  onChange,
  controlId,
  values,
  buttonClassName,
  renderLabel,
}: QuestionControlProps & {
  values: number[];
  buttonClassName: string;
  renderLabel: (value: number) => React.ReactNode;
}) {
  return (
    <div
      id={controlId}
      tabIndex={-1}
      role="group"
      aria-labelledby={question.id + "-title"}
      className="flex flex-wrap gap-2 outline-none"
    >
      {values.map((entry) => {
        const selected = value === entry;
        return (
          <button
            key={entry}
            type="button"
            disabled={mode === "preview"}
            aria-label={`Rate ${entry}`}
            aria-pressed={mode === "interactive" ? selected : undefined}
            style={outlineButtonStyle(
              theme,
              mode === "interactive" && selected,
            )}
            className={buttonClassName}
            onClick={() => onChange?.(entry)}
          >
            {renderLabel(entry)}
          </button>
        );
      })}
    </div>
  );
}

const RatingControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "RATING" }>
> = (props) => (
  <NumericButtons
    {...props}
    values={Array.from(
      { length: props.question.config.scale },
      (_, i) => i + 1,
    )}
    buttonClassName={
      props.question.config.style === "stars"
        ? "inline-flex size-10 items-center justify-center"
        : "size-10"
    }
    renderLabel={(entry) =>
      props.question.config.style === "stars" ? (
        <Star aria-hidden="true" className="size-5" />
      ) : (
        entry
      )
    }
  />
);

const OpinionScaleControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "OPINION_SCALE" }>
> = (props) => {
  const values: number[] = [];
  for (
    let value = props.question.config.min;
    value <= props.question.config.max;
    value += 1
  )
    values.push(value);
  return (
    <div className="flex flex-col gap-2">
      <NumericButtons
        {...props}
        values={values}
        buttonClassName="size-10"
        renderLabel={(v) => v}
      />
      {(props.question.config.minLabel || props.question.config.maxLabel) && (
        <div className="flex justify-between text-sm opacity-80">
          <span>{props.question.config.minLabel ?? ""}</span>
          <span>{props.question.config.maxLabel ?? ""}</span>
        </div>
      )}
    </div>
  );
};

const YesNoControl: QuestionComponent<
  Extract<QuestionDefinition, { type: "YES_NO" }>
> = ({ question, theme, mode, value, onChange, controlId }) => (
  <div
    id={controlId}
    tabIndex={-1}
    role="group"
    aria-labelledby={question.id + "-title"}
    className="flex flex-wrap gap-2 outline-none"
  >
    {[
      { label: "Yes", answer: true },
      { label: "No", answer: false },
    ].map(({ label, answer }) => {
      const selected = value === answer;
      return (
        <button
          key={label}
          type="button"
          disabled={mode === "preview"}
          aria-pressed={mode === "interactive" ? selected : undefined}
          style={outlineButtonStyle(theme, mode === "interactive" && selected)}
          className="min-h-11 px-5"
          onClick={() => onChange?.(answer)}
        >
          {label}
        </button>
      );
    })}
  </div>
);

/**
 * Respondent controls keyed by question type. `preview` mode renders the
 * same controls disabled with no bound value (used by the builder preview);
 * `interactive` mode binds real answer state (public renderer). Controls
 * are pure presentational components: a future animation layer wraps the
 * section shells, never these controls.
 */
export const questionRendererRegistry: RendererRegistry = {
  SHORT_TEXT: ShortTextControl,
  LONG_TEXT: LongTextControl,
  MULTIPLE_CHOICE: MultipleChoiceControl,
  CHECKBOXES: CheckboxesControl,
  DROPDOWN: DropdownControl,
  EMAIL: EmailControl,
  NUMBER: NumberControl,
  PHONE: PhoneControl,
  URL: UrlControl,
  DATE: DateControl,
  RATING: RatingControl,
  OPINION_SCALE: OpinionScaleControl,
  YES_NO: YesNoControl,
};

export function QuestionControl(props: QuestionControlProps) {
  const Control = questionRendererRegistry[props.question.type] as FC<
    QuestionControlProps<QuestionDefinition>
  >;
  return <Control {...props} />;
}

/**
 * A question section: title (with required marker), description, control,
 * and an optional inline error. Kept separate from the control so layout
 * shells (and future animation wrappers) compose sections as units.
 *
 * `media` is a reserved slot for future per-question media (image/GIF/
 * video beside the question text). No definition field feeds it yet;
 * shells pass nothing and the layout collapses to the text column alone.
 */
export function QuestionSection({
  question,
  theme,
  headingLevel = 3,
  mode,
  value,
  onChange,
  error,
  variant = "plain",
  media,
}: {
  question: QuestionDefinition;
  theme: Theme;
  headingLevel?: 2 | 3;
  mode: RendererMode;
  value?: AnswerValue | undefined;
  onChange?: (value: AnswerValue) => void;
  error?: string;
  variant?: "plain" | "card";
  media?: ReactNode;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const headingId = `${question.id}-title`;
  const errorId = `${question.id}-error`;
  const section = (
    <section
      aria-labelledby={headingId}
      aria-describedby={error ? errorId : undefined}
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <Heading
              id={headingId}
              tabIndex={-1}
              className="text-base font-semibold text-balance outline-none"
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
          <QuestionControl
            question={question}
            theme={theme}
            mode={mode}
            value={value}
            onChange={onChange}
            invalid={Boolean(error)}
            controlId={`${question.id}-control`}
          />
          {error ? (
            <p id={errorId} role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
        {media ? <div className="shrink-0 sm:w-2/5">{media}</div> : null}
      </div>
    </section>
  );

  if (variant === "card") {
    return (
      <div style={getCardStyle(theme)} className="p-5">
        {section}
      </div>
    );
  }
  return section;
}

/** Read-only preview section (MVP-12 behavior preserved). */
export function PreviewQuestion({
  question,
  theme,
  headingLevel = 3,
}: {
  question: QuestionDefinition;
  theme: Theme;
  headingLevel?: 2 | 3;
}) {
  return (
    <QuestionSection
      question={question}
      theme={theme}
      headingLevel={headingLevel}
      mode="preview"
    />
  );
}

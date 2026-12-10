"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FORM_DEFINITION_LIMITS,
  getQuestionTypeDefinition,
  questionSchema,
  type QuestionDefinition,
} from "@/lib/form-definition";

type QuestionConfigEditorProps = {
  question: QuestionDefinition;
  disabled: boolean;
  onConfigChange: (config: unknown, editGroupKey?: string) => void;
  onValidityChange: (hasInvalidDraft: boolean) => void;
};

type RawDrafts = Record<string, string>;

function parseNumericDraft(
  questionType: QuestionDefinition["type"],
  key: string,
  raw: string,
) {
  if (raw.trim() === "") {
    if (
      questionType === "RATING" ||
      (questionType === "OPINION_SCALE" && (key === "min" || key === "max"))
    ) {
      return Number.NaN;
    }
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function applyRawDrafts(
  question: QuestionDefinition,
  drafts: RawDrafts,
): unknown {
  const config = { ...question.config };
  for (const [key, raw] of Object.entries(drafts)) {
    if (key.startsWith("option:")) continue;
    if (
      ["placeholder", "minDate", "maxDate", "minLabel", "maxLabel"].includes(
        key,
      )
    ) {
      Object.assign(config, {
        [key]: raw === "" && key.endsWith("Label") ? null : raw,
      });
      continue;
    }
    if (
      [
        "minLength",
        "maxLength",
        "minSelections",
        "maxSelections",
        "min",
        "max",
        "scale",
      ].includes(key)
    ) {
      Object.assign(config, {
        [key]: parseNumericDraft(question.type, key, raw),
      });
    }
  }

  if ("options" in config && "options" in question.config) {
    Object.assign(config, {
      options: question.config.options.map((option) => ({
        ...option,
        label: drafts[`option:${option.id}`] ?? option.label,
      })),
    });
  }
  return config;
}

export function QuestionConfigEditor({
  question,
  disabled,
  onConfigChange,
  onValidityChange,
}: QuestionConfigEditorProps) {
  const [drafts, setDrafts] = useState<RawDrafts>({});
  const [validationMessage, setValidationMessage] = useState("");
  const [invalidDraftKey, setInvalidDraftKey] = useState<string | null>(null);
  const definition = getQuestionTypeDefinition(question.type);

  function update(
    patch: Record<string, unknown>,
    rawKey?: string,
    rawValue?: string,
  ) {
    const nextDrafts =
      rawKey === undefined || rawValue === undefined
        ? drafts
        : { ...drafts, [rawKey]: rawValue };
    const candidate = {
      ...(applyRawDrafts(question, nextDrafts) as object),
      ...patch,
    };
    const parsedConfig = definition.configSchema.safeParse(candidate);
    const parsedQuestion = questionSchema.safeParse({
      ...question,
      config: candidate,
    });

    if (parsedConfig.success && parsedQuestion.success) {
      setDrafts({});
      setValidationMessage("");
      setInvalidDraftKey(null);
      onValidityChange(false);
      onConfigChange(
        parsedQuestion.data.config,
        rawKey
          ? `config:${question.id}:${rawKey}`
          : `config:${question.id}:settings`,
      );
      return;
    }

    if (rawKey !== undefined && rawValue !== undefined) setDrafts(nextDrafts);
    if (rawKey !== undefined) setInvalidDraftKey(rawKey);
    const issue = parsedConfig.success
      ? parsedQuestion.error?.issues[0]
      : parsedConfig.error.issues[0];
    setValidationMessage(
      issue?.message ??
        "These settings need attention before they can be saved.",
    );
    onValidityChange(true);
  }

  function changeRaw(key: string, value: string) {
    update({}, key, value);
  }

  function value(key: string, fallback: string | number | null) {
    return drafts[key] ?? (fallback === null ? "" : String(fallback));
  }

  function textField(
    key: string,
    label: string,
    current: string,
    options: { maxLength?: number; placeholder?: string } = {},
  ) {
    const id = `config-${question.id}-${key}`;
    return (
      <div className="grid gap-2" key={key}>
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={id}
          value={value(key, current)}
          maxLength={options.maxLength ?? FORM_DEFINITION_LIMITS.placeholder}
          placeholder={options.placeholder}
          disabled={disabled}
          aria-invalid={invalidDraftKey === key || undefined}
          onChange={(event) => changeRaw(key, event.currentTarget.value)}
        />
        {options.maxLength ? (
          <p className="text-xs text-muted-foreground">
            Up to {options.maxLength} characters.
          </p>
        ) : null}
      </div>
    );
  }

  function nullableNumberField(
    key: string,
    label: string,
    current: number | null,
    hint = "Leave blank for no limit.",
  ) {
    const id = `config-${question.id}-${key}`;
    return (
      <div className="grid gap-2" key={key}>
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={id}
          type="number"
          min={0}
          step={1}
          value={value(key, current)}
          disabled={disabled}
          aria-invalid={invalidDraftKey === key || undefined}
          onChange={(event) => changeRaw(key, event.currentTarget.value)}
        />
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    );
  }

  function requiredNumberField(
    key: string,
    label: string,
    current: number,
    min: number,
    max: number,
    hint?: string,
  ) {
    const id = `config-${question.id}-${key}`;
    return (
      <div className="grid gap-2" key={key}>
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={id}
          type="number"
          min={min}
          max={max}
          step={1}
          value={value(key, current)}
          disabled={disabled}
          aria-invalid={invalidDraftKey === key || undefined}
          onChange={(event) => changeRaw(key, event.currentTarget.value)}
        />
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    );
  }

  function dateField(
    key: "minDate" | "maxDate",
    label: string,
    current: string | null,
  ) {
    const id = `config-${question.id}-${key}`;
    return (
      <div className="grid gap-2" key={key}>
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={id}
          type="date"
          value={value(key, current)}
          disabled={disabled}
          aria-invalid={invalidDraftKey === key || undefined}
          onChange={(event) =>
            update(
              {
                [key]: event.currentTarget.value || null,
              },
              key,
              event.currentTarget.value,
            )
          }
        />
        <p className="text-xs text-muted-foreground">
          Leave blank for no limit.
        </p>
      </div>
    );
  }

  function optionEditor() {
    if (!("options" in question.config)) return null;
    const options = question.config.options;
    const atLimit = options.length >= FORM_DEFINITION_LIMITS.optionsPerQuestion;

    function updateOptions(nextOptions: typeof options) {
      update({ options: nextOptions });
    }

    return (
      <fieldset className="grid gap-3">
        <legend className="text-sm font-medium">Answer options</legend>
        <ol className="grid gap-2" aria-label="Answer options">
          {options.map((option, index) => {
            const inputId = `config-${question.id}-option-${option.id}`;
            const optionDraftKey = `option:${option.id}`;
            return (
              <li
                key={option.id}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-lg border border-border p-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
              >
                <span className="hidden min-w-7 pb-2 text-sm text-muted-foreground sm:inline">
                  {index + 1}.
                </span>
                <div className="grid min-w-0 gap-1.5">
                  <Label className="sr-only" htmlFor={inputId}>
                    Option {index + 1} label
                  </Label>
                  <Input
                    id={inputId}
                    name={inputId}
                    value={value(`option:${option.id}`, option.label)}
                    maxLength={FORM_DEFINITION_LIMITS.optionLabel}
                    disabled={disabled}
                    aria-invalid={
                      invalidDraftKey === optionDraftKey || undefined
                    }
                    onChange={(event) =>
                      update({}, optionDraftKey, event.currentTarget.value)
                    }
                  />
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Move option ${index + 1} up`}
                    disabled={
                      disabled || Boolean(validationMessage) || index === 0
                    }
                    onClick={() =>
                      updateOptions(moveOption(options, index, index - 1))
                    }
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Move option ${index + 1} down`}
                    disabled={
                      disabled ||
                      Boolean(validationMessage) ||
                      index === options.length - 1
                    }
                    onClick={() =>
                      updateOptions(moveOption(options, index, index + 1))
                    }
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    aria-label={`Remove option ${index + 1}`}
                    disabled={disabled || Boolean(validationMessage)}
                    onClick={() =>
                      updateOptions(
                        options.filter(({ id }) => id !== option.id),
                      )
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          disabled={disabled || Boolean(validationMessage) || atLimit}
          onClick={() =>
            updateOptions([...options, { id: crypto.randomUUID(), label: "" }])
          }
        >
          <Plus data-icon="inline-start" aria-hidden="true" />
          Add option
        </Button>
        <p className="text-xs text-muted-foreground">
          {options.length} of {FORM_DEFINITION_LIMITS.optionsPerQuestion}{" "}
          options
        </p>
      </fieldset>
    );
  }

  const optionSettings = optionEditor();
  const settings = (() => {
    switch (question.type) {
      case "SHORT_TEXT":
      case "LONG_TEXT":
        return (
          <>
            {textField(
              "placeholder",
              "Placeholder",
              question.config.placeholder,
              {
                maxLength: FORM_DEFINITION_LIMITS.placeholder,
              },
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {nullableNumberField(
                "minLength",
                "Minimum length",
                question.config.minLength,
                "Leave blank for no minimum.",
              )}
              {nullableNumberField(
                "maxLength",
                "Maximum length",
                question.config.maxLength,
                "Leave blank for no maximum.",
              )}
            </div>
          </>
        );
      case "MULTIPLE_CHOICE":
        return optionSettings;
      case "CHECKBOXES":
        return (
          <>
            {optionSettings}
            <div className="grid gap-4 sm:grid-cols-2">
              {nullableNumberField(
                "minSelections",
                "Minimum selections",
                question.config.minSelections,
              )}
              {nullableNumberField(
                "maxSelections",
                "Maximum selections",
                question.config.maxSelections,
              )}
            </div>
          </>
        );
      case "DROPDOWN":
        return (
          <>
            {textField(
              "placeholder",
              "Placeholder",
              question.config.placeholder,
              {
                maxLength: FORM_DEFINITION_LIMITS.placeholder,
              },
            )}
            {optionSettings}
          </>
        );
      case "EMAIL":
      case "PHONE":
      case "URL":
        return textField(
          "placeholder",
          "Placeholder",
          question.config.placeholder,
          {
            maxLength: FORM_DEFINITION_LIMITS.placeholder,
          },
        );
      case "NUMBER":
        return (
          <>
            {textField(
              "placeholder",
              "Placeholder",
              question.config.placeholder,
              {
                maxLength: FORM_DEFINITION_LIMITS.placeholder,
              },
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {nullableNumberField("min", "Minimum value", question.config.min)}
              {nullableNumberField("max", "Maximum value", question.config.max)}
            </div>
            <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm font-medium">
              <input
                type="checkbox"
                name={`config-${question.id}-integer`}
                checked={question.config.integer}
                disabled={disabled}
                onChange={(event) =>
                  update({ integer: event.currentTarget.checked })
                }
                className="size-4 accent-primary"
              />
              Whole numbers only
            </label>
          </>
        );
      case "DATE":
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            {dateField("minDate", "Earliest date", question.config.minDate)}
            {dateField("maxDate", "Latest date", question.config.maxDate)}
          </div>
        );
      case "RATING":
        return (
          <>
            {requiredNumberField(
              "scale",
              "Rating scale",
              question.config.scale,
              1,
              10,
              "Choose a scale from 1 to 10.",
            )}
            <div className="grid gap-2">
              <Label htmlFor={`config-${question.id}-style`}>
                Display style
              </Label>
              <select
                id={`config-${question.id}-style`}
                name={`config-${question.id}-style`}
                value={question.config.style}
                disabled={disabled}
                onChange={(event) =>
                  update({ style: event.currentTarget.value })
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="stars">Stars</option>
                <option value="numbers">Numbers</option>
              </select>
            </div>
          </>
        );
      case "OPINION_SCALE":
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {requiredNumberField(
                "min",
                "Minimum value",
                question.config.min,
                1,
                10,
              )}
              {requiredNumberField(
                "max",
                "Maximum value",
                question.config.max,
                1,
                10,
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {textField(
                "minLabel",
                "Minimum label",
                question.config.minLabel ?? "",
                { maxLength: 200, placeholder: "Optional" },
              )}
              {textField(
                "maxLabel",
                "Maximum label",
                question.config.maxLabel ?? "",
                { maxLength: 200, placeholder: "Optional" },
              )}
            </div>
          </>
        );
      case "YES_NO":
        return (
          <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
            Yes / no questions do not have additional answer settings.
          </p>
        );
    }
  })();

  return (
    <section
      className="grid min-w-0 gap-5"
      aria-labelledby={`config-heading-${question.id}`}
    >
      <div>
        <h3 id={`config-heading-${question.id}`} className="font-medium">
          Answer settings
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure how {definition.displayName.toLowerCase()} answers are
          collected.
        </p>
      </div>
      {settings}
      {validationMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {validationMessage}
        </p>
      ) : null}
    </section>
  );
}

function moveOption<T>(options: readonly T[], from: number, to: number): T[] {
  const reordered = [...options];
  const [option] = reordered.splice(from, 1);
  reordered.splice(to, 0, option);
  return reordered;
}

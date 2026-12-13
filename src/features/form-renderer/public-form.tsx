"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import {
  Controller,
  useForm,
  type FieldErrors,
  type Resolver,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  buildAnswerSchema,
  getThemeBorderRadius,
  getThemeFontSize,
  getThemeFontStack,
  type FormAnswers,
  type FormDefinition,
} from "@/lib/form-definition";
import { QuestionSection } from "./question-renderer-registry";

type Theme = FormDefinition["theme"];

const PublicConversationalForm = dynamic(
  () =>
    import("./public-conversational-form").then(
      (mod) => mod.PublicConversationalForm,
    ),
  {
    ssr: false,
    loading: () => (
      <div aria-busy="true" className="min-h-64">
        <span className="sr-only">Loading form…</span>
      </div>
    ),
  },
);

function shellStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.backgroundColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius: getThemeBorderRadius(theme.borderRadius),
    color: theme.textColor,
    fontFamily: getThemeFontStack(theme.fontFamily),
    fontSize: getThemeFontSize(theme.fontScale),
  };
}

function submitStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.primaryColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.backgroundColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    padding: "0.625rem 1.5rem",
  };
}

/**
 * Interactive public renderer. One React Hook Form instance (schema
 * generated from the definition) is shared by both layout shells:
 * conversational (lazy-loaded, MVP-14) and stacked classic (MVP-15
 * refines it). Answers live only in this form instance; validation runs
 * through the generated Zod schema shared with the future server-side
 * submission path (MVP-17).
 */
export function PublicForm({
  title,
  description,
  definition,
}: {
  title: string;
  description: string | null;
  definition: FormDefinition;
}) {
  const theme = definition.theme;
  const schema = useMemo(() => buildAnswerSchema(definition), [definition]);
  const [submitted, setSubmitted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const form = useForm<FormAnswers>({
    resolver: zodResolver(schema) as Resolver<FormAnswers>,
    defaultValues: {},
  });
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = form;

  function focusFirstInvalid(formErrors: FieldErrors<FormAnswers>) {
    const firstInvalid = definition.questions.find(
      (question) => formErrors[question.id],
    );
    if (firstInvalid) {
      document.getElementById(`${firstInvalid.id}-control`)?.focus();
    }
  }

  const onSubmit = handleSubmit(() => setSubmitted(true), focusFirstInvalid);

  if (submitted) {
    return (
      <div style={shellStyle(theme)} className="flex flex-col gap-3 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-balance">
          {definition.thankYouScreen.title || "Thank you"}
        </h1>
        {definition.thankYouScreen.description ? (
          <p className="whitespace-pre-wrap opacity-80">
            {definition.thankYouScreen.description}
          </p>
        ) : null}
        <p className="mt-2 text-sm opacity-70">
          This form is shown through the public renderer preview — responses are
          not being collected yet.
        </p>
      </div>
    );
  }

  if (definition.settings.layout === "conversational") {
    return (
      <form
        noValidate
        style={shellStyle(theme)}
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="p-6 sm:p-8">
          <PublicConversationalForm
            title={title}
            description={description}
            definition={definition}
            form={form}
            hydrated={hydrated}
            onValidSubmit={() => setSubmitted(true)}
            onInvalidSubmit={focusFirstInvalid}
          />
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate style={shellStyle(theme)}>
      <div className="flex flex-col gap-8 p-6 sm:p-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          {description ? (
            <p className="whitespace-pre-wrap opacity-80">{description}</p>
          ) : null}
        </header>

        {definition.welcomeScreen.enabled ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold text-balance">
              {definition.welcomeScreen.title || "Welcome"}
            </h2>
            {definition.welcomeScreen.description ? (
              <p className="whitespace-pre-wrap opacity-80">
                {definition.welcomeScreen.description}
              </p>
            ) : null}
          </section>
        ) : null}

        {definition.questions.map((question) => (
          <Controller
            key={question.id}
            name={question.id}
            control={control}
            render={({ field }) => (
              <QuestionSection
                question={question}
                theme={theme}
                headingLevel={2}
                mode="interactive"
                value={field.value}
                onChange={field.onChange}
                error={errors[question.id]?.message}
              />
            )}
          />
        ))}

        <div>
          <button
            type="submit"
            style={submitStyle(theme)}
            className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!hydrated}
          >
            Submit
          </button>
        </div>
      </div>
    </form>
  );
}

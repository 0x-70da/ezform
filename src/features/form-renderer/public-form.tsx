"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  buildAnswerSchema,
  type FormAnswers,
  type FormDefinition,
} from "@/lib/form-definition";
import { PublicClassicForm } from "./public-classic-form";
import { getFormShellStyle } from "./theme-styles";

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

/**
 * Interactive public renderer. One React Hook Form instance (schema
 * generated from the definition) is shared by both layout shells:
 * conversational (lazy-loaded) and classic. Answers live only in this
 * form instance; validation runs through the generated Zod schema shared
 * with the future server-side submission path (MVP-17).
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
  const { handleSubmit } = form;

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
      <div
        style={getFormShellStyle(theme)}
        className="flex flex-col gap-3 p-6 sm:p-8"
      >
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
        style={getFormShellStyle(theme)}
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
    <form onSubmit={onSubmit} noValidate style={getFormShellStyle(theme)}>
      <div className="p-6 sm:p-8">
        <PublicClassicForm
          title={title}
          description={description}
          definition={definition}
          form={form}
          hydrated={hydrated}
        />
      </div>
    </form>
  );
}

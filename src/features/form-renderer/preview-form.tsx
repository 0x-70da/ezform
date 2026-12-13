"use client";

import type { CSSProperties } from "react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  getThemeBorderRadius,
  getThemeFontSize,
  getThemeFontStack,
  type FormDefinition,
} from "@/lib/form-definition";
import { PreviewQuestion } from "./question-renderer-registry";
import { PreviewConversational } from "./preview-conversational";

type Theme = FormDefinition["theme"];

function themeShellStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.backgroundColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius: getThemeBorderRadius(theme.borderRadius),
    color: theme.textColor,
    fontFamily: getThemeFontStack(theme.fontFamily),
    fontSize: getThemeFontSize(theme.fontScale),
  };
}

function ScreenSection({
  title,
  description,
  headingLevel = 2,
}: {
  title: string;
  description: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section className="flex flex-col gap-2">
      <Heading className="text-2xl font-semibold text-balance">{title}</Heading>
      {description ? (
        <p className="whitespace-pre-wrap opacity-80">{description}</p>
      ) : null}
    </section>
  );
}

/**
 * Read-only preview of a saved draft definition in its configured layout.
 * Answers cannot be entered or submitted here; see the page banner.
 */
export function PreviewForm({ definition }: { definition: FormDefinition }) {
  const theme = definition.theme;
  const shellStyle = themeShellStyle(theme);

  if (definition.settings.layout === "conversational") {
    return (
      <div style={shellStyle} className="p-6 sm:p-8">
        <PreviewConversational definition={definition} />
      </div>
    );
  }

  return (
    <div style={shellStyle} className="flex flex-col gap-8 p-6 sm:p-8">
      {definition.welcomeScreen.enabled ? (
        <ScreenSection
          title={definition.welcomeScreen.title || "Welcome"}
          description={definition.welcomeScreen.description}
        />
      ) : null}
      {definition.questions.length > 0 ? (
        definition.questions.map((question) => (
          <PreviewQuestion
            key={question.id}
            question={question}
            theme={theme}
            headingLevel={3}
          />
        ))
      ) : (
        <Empty
          className="border border-dashed"
          style={{ borderColor: `${theme.primaryColor}66` }}
        >
          <EmptyHeader>
            <EmptyTitle>No questions yet</EmptyTitle>
            <EmptyDescription>
              This form has no questions. Add questions in the builder to see
              them here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <ScreenSection
        title={definition.thankYouScreen.title || "Thank you"}
        description={definition.thankYouScreen.description}
      />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicForm } from "@/features/form-renderer/public-form";
import { getPublishedFormBySlug } from "@/server/modules/forms/public-forms.service";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const form = await getPublishedFormBySlug(slug);
  if (!form) {
    return { title: "Form not available · FormFlow" };
  }
  return {
    title: form.title,
    description: form.description ?? "A form published with FormFlow.",
  };
}

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const form = await getPublishedFormBySlug(slug);
  if (!form) notFound();

  return (
    <div
      className="min-h-dvh"
      style={{ backgroundColor: form.definition.theme.backgroundColor }}
    >
      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-16">
        <PublicForm
          title={form.title}
          description={form.description}
          definition={form.definition}
        />
      </main>
    </div>
  );
}

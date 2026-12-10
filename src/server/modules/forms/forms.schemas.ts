import { z } from "zod";

function hasUnsupportedControlCharacters(value: string) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    );
  });
}

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(80, "Slug must be 80 characters or fewer.")
  .refine((value) => value === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), {
    message: "Use lowercase letters, numbers, and single hyphens.",
  });

const titleSchema = z
  .string()
  .trim()
  .min(1, "Enter a form title.")
  .max(120, "Title must be 120 characters or fewer.")
  .refine((value) => !hasUnsupportedControlCharacters(value), {
    message: "Title contains unsupported characters.",
  });

const descriptionSchema = z
  .string()
  .trim()
  .max(1000, "Description must be 1,000 characters or fewer.")
  .transform((value) => value || null)
  .refine(
    (value) => value === null || !hasUnsupportedControlCharacters(value),
    { message: "Description contains unsupported characters." },
  );

export const createFormSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  slug: slugSchema,
});

export const updateFormSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  slug: slugSchema.refine((value) => value.length > 0, "Enter a form slug."),
});

export const listFormsSchema = z.object({
  query: z.string().trim().max(120).default(""),
  status: z.enum(["active", "archived", "all"]).default("active"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const formIdSchema = z.string().uuid();

export const saveFormDefinitionActionSchema = z.strictObject({
  formId: formIdSchema,
  expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  definition: z.unknown().refine((value) => value !== undefined),
});

export type CreateFormInput = z.infer<typeof createFormSchema>;
export type UpdateFormInput = z.infer<typeof updateFormSchema>;
export type ListFormsInput = z.infer<typeof listFormsSchema>;
export type SaveFormDefinitionActionInput = z.infer<
  typeof saveFormDefinitionActionSchema
>;

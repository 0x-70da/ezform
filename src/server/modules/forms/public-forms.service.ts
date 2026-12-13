import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import {
  InvalidFormDefinitionError,
  migrateFormDefinition,
  type FormDefinition,
} from "@/lib/form-definition";
import { db } from "@/server/db/client";
import { forms, formVersions } from "@/server/db/schema";

export type PublishedForm = {
  title: string;
  description: string | null;
  slug: string;
  definition: FormDefinition;
  versionNumber: number;
  publishedAt: Date;
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Loads the published snapshot for a public slug. Returns null for every
 * non-publishable case (unknown slug, draft/closed/archived form, missing
 * or corrupt snapshot) so callers cannot distinguish them. Never falls
 * back to the draft definition and never returns workspace/user data.
 * Publishing itself arrives in MVP-16; this is the read boundary it feeds.
 */
export const getPublishedFormBySlug = cache(
  async (slug: string): Promise<PublishedForm | null> => {
    if (slug.length > 80 || !SLUG_PATTERN.test(slug)) return null;

    const [row] = await db
      .select({
        title: forms.title,
        description: forms.description,
        slug: forms.slug,
        definition: formVersions.definition,
        versionNumber: formVersions.versionNumber,
        publishedAt: formVersions.publishedAt,
      })
      .from(forms)
      .innerJoin(
        formVersions,
        and(
          eq(formVersions.id, forms.publishedVersionId),
          eq(formVersions.formId, forms.id),
        ),
      )
      .where(and(eq(forms.slug, slug), eq(forms.status, "PUBLISHED")))
      .limit(1);

    if (!row) return null;

    let definition: FormDefinition;
    try {
      definition = migrateFormDefinition(row.definition);
    } catch (error) {
      if (error instanceof InvalidFormDefinitionError) return null;
      throw error;
    }

    return {
      title: row.title,
      description: row.description,
      slug: row.slug,
      definition,
      versionNumber: row.versionNumber,
      publishedAt: row.publishedAt,
    };
  },
);

# MVP-07: Form Definition Schema & Question Registry

## Status

Implemented. This document records the scope and acceptance criteria for MVP-07 and the delivered implementation. Verification results are recorded in the delivery summary.

## Objective

Introduce the canonical, versioned form-definition contract that every later form feature will share. After MVP-07, each form owns a validated draft definition, every question type has one registry entry that defines its configuration schema and defaults, and invalid or malformed definitions fail safely. The contract is persisted in PostgreSQL and read back through an authorized server boundary.

This is the schema and registry foundation, not the builder. MVP-08 builds the visual editor against the registry created here. MVP-09 adds the per-type configuration panels. MVP-12/13 render the definition to respondents. MVP-16 publishes immutable versions. MVP-17 validates answers. Without this contract, each of those milestones would invent its own definition shape.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §6 (lifecycle), §7 (builder), §8 (question types), §9 (rendering), §10 (logic), §26 (definition contract), §31 (testing), and §37 (architectural principles).
2. `AGENTS.md`, especially form-engine, validation, database, security, code-quality, and testing standards.
3. `mvp/MVP-06.md` and the shipped forms implementation: schema, service, policy, Server Actions, routes, and tests.
4. `mvp/MVP-05.md` for the dashboard shell, UI primitives, accessibility conventions, and `instant = false` usage.
5. Existing code before changing it: `src/server/db/schema/forms.ts`, `src/server/modules/forms/*`, `src/app/(dashboard)/forms/**`, `e2e/forms.spec.ts`, `vitest.config.mts`, and `package.json`.
6. Current official Zod and Drizzle documentation through Context7. Installed versions at planning time: `zod@4.6.7`, `drizzle-orm`/`drizzle-kit@1.0.0-rc.6`, `next@16.5.0`. Verify the exact supported APIs before writing code; these are current/prerelease versions, not assumptions.
7. The repository Drizzle skill for tracked migration generation. Generate, review, and apply a forward-only migration. Never use `db:push` as the migration workflow.

If the repository conflicts with this plan, report the conflict before changing scope or architecture. Do not pull builder, publishing, rendering, logic, or response work into this milestone.

## Current baseline

- MVP-06 created `forms` with metadata, lifecycle status, global slug uniqueness, workspace scoping, role policy, and CRUD/archive/restore/delete. The form detail page edits metadata only.
- `forms` has no definition column, no definition revision, no `form_versions`, and no `responses`. Forms can only be `DRAFT` or `ARCHIVED` through application flows; `PUBLISHED`/`CLOSED` remain reserved.
- There is no form-definition module, no question registry, no JSON schema validation, and no read-only structure UI.
- `src/server/modules/forms/forms.service.ts` and other server modules import `server-only`. Vitest currently has no `server-only` alias, no `.env` setup, and no database-backed test suite. Playwright is the only real-database coverage.
- PostgreSQL may be unreachable in a given environment. Report database-backed checks as `BLOCKED` when that happens; never claim they passed.

The implementer must verify this baseline against the active branch before starting.

## Product decisions

1. **The form definition is the single source of truth for structure.** It is versioned with `schemaVersion: 1`, stored as validated JSONB in `forms.draft_definition`, and read through Zod. Metadata that already has columns (title, description, slug, status) is not duplicated inside the definition.
2. **One isomorphic definition module.** Schemas, registry metadata, defaults, factories, and migrations live in `src/lib/form-definition/`. That module must not import React, `server-only`, `node:*`, Drizzle, or database code, so the builder (MVP-08) and a future public renderer can share it. Server persistence stays in the forms server module.
3. **Discriminated unions, not loose records.** `QuestionDefinition` is a discriminated union on `type`; each registry entry owns its config Zod schema. PLAN §26's conceptual `Record<string, unknown>` is intentionally superseded by the concrete schemas PLAN §26 itself requires. Do not validate questions with ad-hoc conditional checks scattered through the application.
4. **The registry owns schemas; UI owns components.** Each entry provides the type id, display name, description, config schema, default-config factory, and full question schema. React editor/renderer components are not placed in the shared module. MVP-08/09 add builder component maps keyed by the same type ids; MVP-13 adds a renderer map. This keeps the builder and renderer independent.
5. **All 13 initial question types are registered in MVP-07.** This milestone defines their schema and defaults only. MVP-09 owns their builder configuration panels and type-specific settings UI; MVP-13 owns respondent rendering; MVP-17/21 own answer validation and advanced rules. Registering the schemas together keeps the v1 contract stable and avoids repeated union churn.
6. **Array order is question order.** There is no persisted `position` field and no second ordering representation. The renderer derives an index from the array, which prevents duplicated order state from drifting during reorder. This is a deliberate clarification of PLAN §8.3's conceptual `position` property.
7. **Identities are stable and explicit.** Question IDs and choice-option IDs are UUIDs generated when created and preserved across edits and reordering. An option's `id` is its stable value; do not add a second `value` field that can diverge from it. Duplicating a form deep-clones the structure but regenerates question and option IDs, because a copy is a new form identity.
8. **Strict, canonical JSON.** Every object is strict (unknown keys are rejected), every required field is present, and unset values are explicit `null`, not omitted or `undefined`. This makes serialization deterministic and makes accidental client payloads fail closed. Additive question types are compatible within v1; structural changes to the envelope require a schema-version bump and a migration.
9. **Draft validity is not publish validity.** The draft schema enforces shape, safety limits, and internal consistency (for example, `minLength <= maxLength`). It deliberately allows incomplete drafts: blank question titles, empty choice-option lists, and zero questions are valid while editing. Completeness rules belong to preview/publish validation in later milestones. Autosave (MVP-10) must not fail merely because a question is half-written.
10. **Optimistic concurrency is built in now.** Add `forms.definition_revision` as a monotonically increasing integer. A save requires the revision the client read and performs an atomic compare-and-increment. A stale revision returns a conflict without writing. MVP-10 builds the autosave/retry UX on this primitive; MVP-07 does not implement autosave.
11. **Definition edits are limited to editable statuses in this milestone.** `DRAFT` and `ARCHIVED` may be edited. `PUBLISHED`/`CLOSED` cannot occur yet. When MVP-16 introduces publishing, it must allow editing the working draft of a published form while keeping published snapshots immutable.
12. **No publishing, versions, rendering, logic, or responses.** Do not add `form_versions`, `published_version_id`, public routes, answer schemas, conditional logic, validation-rule objects, theme editors, or response tables. Those have designated MVPs.
13. **The only UI addition is a read-only structure summary.** It shows real persisted data. It must not add fake builder buttons, disabled "coming soon" controls, dead Builder/Preview/Responses links, question counts in the forms list (which would require N+1 parsing), or fabricated metrics.
14. **Duplicate copies the definition.** MVP-06 deferred definition copying until a schema existed. Update duplicate to copy the validated structure with fresh IDs and `definition_revision = 0`.
15. **Layout and theme live inside the definition.** Do not add parallel `forms.layout` or theme columns. The definition is their source of truth; MVP-11 adds the customization UI.
16. **No new packages.** The installed Zod, Drizzle, PostgreSQL, Next.js, Vitest, Playwright, and UI stack cover this milestone. Use the Web Crypto `crypto.randomUUID()` global and `structuredClone()`, both available in supported Node and browsers, not `node:crypto`.
17. **Persistence is a service boundary; the editor action comes later.** Add `getFormDefinition`/`saveFormDefinition` to the forms service and test them directly. Do not add an unused Server Action or hidden editing endpoint in MVP-07. MVP-08 wires the builder to the same service.
18. **Existing forms are backfilled safely.** The migration adds the definition column with a canonical v1 default so every existing row remains valid. Never leave the column nullable and never rewrite/delete existing form data.

## Scope

### Included

- A canonical `FormDefinition` contract with `schemaVersion`, settings, theme defaults, welcome/thank-you screens, and question definitions.
- A question-type registry for the 13 initial types, with per-type config schemas and default-config factories.
- Pure helpers: canonical empty definition, question factory, duplicate clone, schema parsing, schema-version migration, size/limit enforcement helpers.
- A forward-only migration adding `forms.draft_definition` and `forms.definition_revision`, with backfill of existing rows.
- Authorized server read/save functions with optimistic concurrency and safe error codes.
- Definition copying on form duplicate.
- A read-only "Structure" section on the form detail page.
- Unit tests, database integration tests, Playwright coverage, and README documentation.
- Minimal Vitest infrastructure needed to import server services against the real database (`server-only` stub alias and `.env` loading), only if the integration suite is implemented.

### Excluded

- The visual builder, question palette, editor panels, drag-and-drop, undo/redo, autosave UI, or any definition-editing control. MVP-08 through MVP-10 own these.
- Publishing, closing, reopening, immutable published versions, public slugs/routes, preview rendering, or any public exposure of definitions. MVP-12/13/16 own these.
- Answer schemas, answer validation, conditional logic, validation-rule editing, file uploads, templates, themes UI, analytics, notifications, and responses.
- Changes to workspace, authentication, invitation, role, or form-lifecycle semantics.
- A REST/developer API for definitions.
- N+1 question counting in the forms list or dashboard.
- A second representation of question order, option values, or form layout/theme outside the definition.

## Roles and definition capabilities

Form authorization remains the MVP-06 workspace membership and form policy. The existing `update` capability now also governs definition saves.

| Capability                          | OWNER | ADMIN | EDITOR | VIEWER |
| ----------------------------------- | ----: | ----: | -----: | -----: |
| View the read-only structure summary |   Yes |   Yes |    Yes |    Yes |
| Read the validated definition       |   Yes |   Yes |    Yes |    Yes |
| Save/update the draft definition    |   Yes |   Yes |    Yes |     No |
| Duplicate a form with its structure |   Yes |   Yes |    Yes |     No |
| Archive, restore, delete            |   Yes |   Yes |     No |     No |

Publishing and closing remain deferred to MVP-16 for every role.

- Hidden UI is not authorization. Every definition read/write revalidates session, workspace membership, and capability server-side.
- The active-workspace cookie remains a navigation preference. A forged workspace ID, form ID, role, or revision cannot grant access.
- A form outside the caller's authorized workspace is indistinguishable from a missing form.

## Form definition contract

### Envelope

```ts
// Illustrative shape; implement with Zod and derive the TypeScript types.
type FormDefinition = {
  schemaVersion: 1;
  settings: {
    layout: "conversational" | "classic";
    showProgress: boolean;
    allowBackNavigation: boolean;
  };
  theme: {
    preset: string;
    primaryColor: string; // #RRGGBB
    backgroundColor: string; // #RRGGBB
    textColor: string; // #RRGGBB
  };
  welcomeScreen: {
    enabled: boolean;
    title: string;
    description: string;
  };
  questions: QuestionDefinition[];
  thankYouScreen: {
    title: string;
    description: string;
  };
};
```

Canonical empty v1 definition:

```ts
{
  schemaVersion: 1,
  settings: {
    layout: "conversational",
    showProgress: true,
    allowBackNavigation: true,
  },
  theme: {
    preset: "default",
    primaryColor: "#0f766e",
    backgroundColor: "#ffffff",
    textColor: "#0f172a",
  },
  welcomeScreen: { enabled: false, title: "", description: "" },
  questions: [],
  thankYouScreen: { title: "Thank you", description: "" },
}
```

The code constant and the migration default must produce identical JSON. Add a test that compares the code factory against a newly inserted row.

### Question definition and registry entry

```ts
type QuestionDefinition =
  | {
      id: string;
      type: "SHORT_TEXT";
      title: string;
      description: string;
      required: boolean;
      config: ShortTextConfig;
    }
  | {
      /* ...one member per registered type... */
    };

type QuestionTypeDefinition = {
  type: QuestionType;
  displayName: string;
  description: string;
  configSchema: z.ZodType; // per-type config
  createDefaultConfig: () => unknown; // generates option IDs where needed
  schema: z.ZodType<QuestionDefinition>; // full discriminated member
};
```

- Derive the union from the registry entries. Do not hand-maintain a parallel question type that can drift from the schemas.
- Every entry has a unique `type`, a non-empty `displayName`, a stable description, and a default config that passes its own schema.
- Question and option IDs are validated as UUIDs. Duplicate question IDs in one definition, and duplicate option IDs within a question, are rejected with field-level issues.
- Question `title` and `description` are plain text. The application must never render them as HTML.

### Initial question types

| `type`            | Display name    | Config fields                                                                 |
| ----------------- | --------------- | ----------------------------------------------------------------------------- |
| `SHORT_TEXT`      | Short text      | `placeholder` (string), `minLength`, `maxLength`                               |
| `LONG_TEXT`       | Long text       | `placeholder`, `minLength`, `maxLength`                                       |
| `MULTIPLE_CHOICE` | Multiple choice | `options: { id, label }[]`; single selection                                   |
| `CHECKBOXES`      | Checkboxes      | `options`, `minSelections: number \| null`, `maxSelections: number \| null`    |
| `DROPDOWN`        | Dropdown        | `options`, `placeholder`                                                       |
| `EMAIL`           | Email           | `placeholder`                                                                  |
| `NUMBER`          | Number          | `placeholder`, `min: number \| null`, `max: number \| null`, `integer: boolean` |
| `PHONE`           | Phone           | `placeholder`                                                                  |
| `URL`             | URL             | `placeholder`                                                                  |
| `DATE`            | Date            | `minDate: string \| null`, `maxDate: string \| null` in `YYYY-MM-DD` format     |
| `RATING`          | Rating          | `scale: 1..10` (default 5), `style: "stars" \| "numbers"`                      |
| `OPINION_SCALE`   | Opinion scale   | `min`, `max` (1..10, `min < max`), `minLabel: string \| null`, `maxLabel: string \| null` |
| `YES_NO`          | Yes / no        | Empty strict config                                                            |

- Choice-type default configs create two blank options with fresh IDs so a new question is immediately usable.
- `minLength <= maxLength`, number `min <= max`, date `minDate <= maxDate`, checkbox selection bounds, and opinion-scale bounds are internal-consistency rules and are validated when present.
- `allowOther`, randomize options, images, country codes, signatures, payments, file upload, and other future capabilities are not added speculatively. A new type is an additive registry entry; if the question envelope itself changes, bump `schemaVersion` and add a migration.
- Answer schemas and per-type validation logic are intentionally absent; they belong to MVP-17/21.

### Limits and canonical serialization

| Rule                                    | Value                                    |
| --------------------------------------- | ---------------------------------------- |
| Questions per definition                | 200 maximum                              |
| Options per choice question             | 100 maximum                              |
| Serialized definition (UTF-8 JSON)      | 256 KiB maximum                          |
| Question title                          | 300 characters                           |
| Question description                    | 2,000 characters                         |
| Option label                            | 200 characters                           |
| Placeholder                             | 200 characters                           |
| Welcome/thank-you title                 | 200 characters                           |
| Welcome/thank-you description           | 1,000 characters                         |
| Theme preset                            | 50 characters                            |
| Colors                                  | `#RRGGBB`                                |
| IDs                                     | RFC 4122 UUIDs                           |

- Reject unsupported control characters in user-visible strings, consistent with the existing forms metadata validation.
- Do not silently trim content in the definition schema; builders need to preserve in-progress input. Length and control-character bounds apply. Publish-time validation may trim and require non-empty values.
- Unknown keys are rejected at every level. A future field is added through a versioned migration, not accepted silently.
- Do not include per-question timestamps, `position`, workspace IDs, form IDs, or server-generated metadata in the definition. Form-level timestamps and scoping already exist on the row.

### Schema versioning

- `CURRENT_SCHEMA_VERSION = 1`.
- A parser accepts only known versions. A missing version, a malformed document, or a version newer than the application supports fails safely with a generic invalid-definition error.
- Keep migrations pure and in one module: `migrateFormDefinition(value: unknown): FormDefinition`. v1 is the current version. Future migrations chain older versions to the current shape in memory.
- Reads migrate in memory only; do not write during a GET/read. The next successful save persists the current version.
- Persisted published snapshots (MVP-16) will use the same migration chain, but published rows must never be rewritten in place.

## Data model and migration requirements

Extend `forms` only:

- `draft_definition jsonb NOT NULL` with a canonical v1 default. Backfills every existing form.
- `definition_revision integer NOT NULL DEFAULT 0`.
- Keep all existing columns, foreign keys, indexes, slugs, and lifecycle semantics unchanged.

Expected SQL shape (review the generated migration; do not hand-edit applied history):

```sql
ALTER TABLE "forms"
  ADD COLUMN "draft_definition" jsonb NOT NULL
    DEFAULT '{ ...canonical v1 JSON... }'::jsonb,
  ADD COLUMN "definition_revision" integer NOT NULL DEFAULT 0;
```

- Add a check that `definition_revision >= 0` if it fits the existing Drizzle/check-constraint conventions. JSON structure validity remains an application concern.
- No new index is justified: definitions are read by form primary key, not filtered by JSON content.
- Do not add `form_versions`, `published_version_id`, `deleted_at`, `questions`, or `logic_rules` tables.
- Generate one tracked forward migration and apply it to the configured development database. Verify existing forms receive a valid v1 definition and that the migration is idempotent through the normal `db:migrate` workflow (not by editing SQL history).
- Update `Form`/`NewForm` inference and any query that selects all columns. In particular, `listForms` must project explicit metadata columns so the forms list never loads every JSONB definition. The detail page may load the definition for the current form only.

## Server contract

Add to `src/server/modules/forms/forms.service.ts` (same forms domain; no new abstraction layer):

```ts
getFormDefinition(
  userId: string,
  workspaceId: string,
  formId: string,
): Promise<{
  definition: FormDefinition;
  revision: number;
  status: FormStatus;
}>;

saveFormDefinition(
  userId: string,
  workspaceId: string,
  formId: string,
  input: { definition: unknown; expectedRevision: number },
): Promise<{
  definition: FormDefinition;
  revision: number;
}>;
```

### Read behavior

1. Authorize `view` through the existing membership check.
2. Select only the definition, revision, and status for the workspace-scoped form.
3. Treat a missing/cross-workspace form as `NOT_FOUND`.
4. Run the stored JSON through the migration + schema parser.
5. Return the validated definition and revision. Never return raw unvalidated JSON to a caller or page.
6. If stored data is invalid or from an unsupported future version, throw `INVALID_DEFINITION` and surface a generic message. Do not auto-overwrite the row and do not log definition contents.

### Save behavior

1. Validate `expectedRevision` as a non-negative integer.
2. Parse the incoming definition with the current schema; reject unknown keys, invalid IDs, duplicates, and limit violations.
3. Enforce the 256 KiB serialized-size limit before touching the database.
4. In a transaction, lock the workspace as the existing forms mutations do, authorize `update`, and load the form row.
5. Reject `PUBLISHED`/`CLOSED` with the existing invalid-transition behavior. Allow `DRAFT`/`ARCHIVED`.
6. Require `form.definitionRevision === expectedRevision`; otherwise throw `CONFLICT` and write nothing.
7. Update `draft_definition`, increment `definition_revision`, and refresh `updated_at`. Return the validated definition and new revision.
8. Use the database as the final integrity boundary. A stale revision must never overwrite a newer save.

Extend `FormErrorCode` with `CONFLICT` and `INVALID_DEFINITION`. Keep error messages generic; do not expose schema paths, another tenant's data, or raw JSON.

### Duplicate behavior

- Fetch and validate the source definition inside the same authorized transaction.
- Deep-clone it, regenerate question IDs and all option IDs, and reset `definition_revision` to `0`.
- Preserve array order, titles, descriptions, configs, settings, theme, welcome, and thank-you content.
- Copy metadata as MVP-06 does. A corrupt source definition fails with `INVALID_DEFINITION` rather than copying invalid data.
- If the source is archived, the duplicate remains a normal `DRAFT`.

## Architecture and file layout

Expected locations; create files only where they own a real responsibility.

```text
src/
├── lib/form-definition/
│   ├── constants.ts            # limits, current schema version, canonical defaults
│   ├── schema.ts               # envelope, settings/theme/screens, FormDefinition schema
│   ├── question-registry.ts    # defineQuestionType helper + 13 entries + union
│   ├── factories.ts            # empty definition, createQuestion, clone for duplicate
│   ├── migrate.ts              # version parsing and forward migration chain
│   └── index.ts                # public exports
├── server/
│   ├── db/schema/forms.ts      # draftDefinition + definitionRevision columns
│   └── modules/forms/
│       ├── forms.service.ts    # authorized read/save + duplicate update
│       └── forms-policy.ts     # unchanged capabilities unless a real gap appears
├── app/(dashboard)/forms/[formId]/page.tsx   # read-only structure summary
└── features/forms/components/form-structure.tsx
```

- The shared module must stay isomorphic. Keep database/service imports out of it.
- Keep `instant = false` on the dynamic form detail page; it reads live workspace-scoped data.
- Do not add a server action until a UI can call it. Do not add an editing route, API endpoint, or test-only production route in this milestone.
- Keep the 13 registry entries in one file initially. Split by question family only if the file becomes genuinely hard to navigate; avoid 13 trivial files.
- Do not introduce repository classes, dependency-injection containers, or a generic schema engine.

## UI: read-only structure summary

On `/forms/[formId]`, add a "Structure" card below the metadata card:

- Show the question count and an ordered list of questions. Each row shows its position, title (fall back to "Untitled question"), the registry `displayName` for its type, and a text "Required" indicator.
- Show layout (`Conversational`/`Classic`) from `settings.layout`.
- Empty state: "No questions yet. The visual builder arrives in MVP-08." This is informative, not a fake control.
- If the stored definition cannot be validated, show an alert with a generic "This form's structure could not be loaded." and no raw JSON or internals.
- Update the existing "metadata only" copy to explain that the structure is stored as a validated draft definition and is not yet editable in the UI.
- No edit buttons, no disabled controls, no Builder/Preview/Responses links, no drag handles, no fake data.
- Use semantic list/heading markup, keep keyboard and screen-reader behavior intact, avoid a second `role="status"` in the shell, and ensure no horizontal overflow on mobile.
- Archived forms still display their structure read-only.

## User journeys and acceptance criteria

### 1. New form structure

1. Creating a form seeds the canonical v1 empty definition and `definition_revision = 0`.
2. The detail page shows the honest empty structure state.
3. Existing metadata create/edit/duplicate/archive/restore/delete journeys are unchanged.

### 2. Read and validate a definition

1. A member with view access can load the validated definition through the service and see the summary.
2. Invalid JSON, unknown question types, unknown keys, duplicate IDs, unsupported schema versions, oversized definitions, or invalid limits are rejected with `INVALID_DEFINITION`.
3. A malformed stored definition produces a safe UI error and does not crash the shell or expose internals.
4. A valid definition round-trips through JSON serialization without changing meaning or order.

### 3. Save a definition

1. OWNER, ADMIN, and EDITOR can save a valid definition for a DRAFT or ARCHIVED form in their workspace.
2. VIEWER, non-members, and cross-workspace callers are denied by the service regardless of UI state.
3. A successful save persists exactly the validated definition, increments the revision once, and refreshes `updated_at`.
4. Saving with a stale `expectedRevision` returns `CONFLICT`, writes nothing, and does not change the stored revision or `updated_at`.
5. Invalid input returns `INVALID_DEFINITION`, writes nothing, and does not reveal another tenant's data.
6. Repeated/concurrent saves cannot silently overwrite a newer revision.

### 4. Question registry

1. Every one of the 13 initial types has one registry entry with unique type id, display metadata, config schema, and a default config that passes validation.
2. The discriminated union narrows `config` correctly by `type`.
3. Unknown types fail parsing and are never treated as a generic question.
4. Adding a future type does not require rewriting the envelope or the builder's core rendering loop.
5. The registry contains no React components and imports no server-only/database code.

### 5. Duplicate with structure

1. Duplicating a form copies its validated structure with fresh question and option IDs, `definition_revision = 0`, and a new form identity.
2. Array order and all configuration values are preserved.
3. The source form is unchanged.
4. A corrupt source fails safely.

### 6. Versioning and migration

1. `schemaVersion` is required and currently must be `1`.
2. Missing, malformed, or future versions are rejected safely.
3. The migration adds the columns, backfills all existing rows, and preserves existing form data and relationships.
4. The code's canonical empty definition and the database default are equivalent.
5. No publish/version table or public route is introduced.

### 7. Accessibility and responsive UI

1. The structure summary is readable at supported mobile and desktop widths without horizontal overflow.
2. Headings, lists, and status/alert messages are announced correctly and avoid duplicate status landmarks.
3. Empty, valid, and invalid states are represented.
4. Existing auth, dashboard, workspace, invitation, and forms E2E flows continue to pass.

## Security requirements

- Derive the actor from a verified session; never trust client-supplied user, workspace, role, form, revision, or definition data.
- Revalidate workspace membership and the `update`/`view` capability on every definition operation.
- Parse all definitions server-side with strict Zod schemas; TypeScript types are not runtime validation.
- Enforce size, count, length, UUID, color, date, and uniqueness limits before persistence.
- Treat stored JSON as untrusted: validate on read as well as write.
- Render user text as text; never interpret definition content as HTML or execute it.
- Do not expose raw definitions, schema issues, workspace metadata, or SQL errors through public UI or error messages.
- Do not log definition content, credentials, tokens, or respondent data.
- Keep the definition out of public routes and APIs; no public exposure in this milestone.
- Use parameterized Drizzle queries and transactions. The revision compare-and-increment must be atomic.
- Reject unknown keys to prevent prototype-pollution-style payloads and silent schema drift.

## Dependency decision

### Add no runtime or development dependencies

- Zod 4 provides strict objects, discriminated unions, refinements, and type inference.
- Drizzle ORM/Kit provides JSONB columns, typed inference, and tracked migrations.
- PostgreSQL provides JSONB storage and the default/backfill.
- `crypto.randomUUID()` and `structuredClone()` are available in the supported Node/browser runtimes.
- Vitest/Playwright already cover pure, database, and browser behavior.
- No `nanoid`, `slugify`, `drizzle-zod`, JSON-schema package, state library, drag-and-drop library, or form-builder package is needed. `dnd-kit` and Zustand arrive with MVP-08/10 when they are actually used.

Recheck compatibility against installed versions and current Context7 documentation during implementation. Do not upgrade or downgrade dependencies without a demonstrated need.

## Testing and verification

### Vitest unit tests

Cover at minimum:

- Canonical empty definition passes, serializes deterministically, and round-trips.
- Every registry entry has a unique type, display metadata, a schema-valid default, and a valid full question schema.
- Valid definitions for each question type, including choice options and numeric/date bounds.
- Unknown type, unknown key, missing `schemaVersion`, future version, malformed JSON, wrong field types.
- Duplicate question IDs and duplicate option IDs.
- Blank titles and empty choice lists are allowed in drafts; overlong values and control characters are rejected.
- `minLength > maxLength`, number `min > max`, date `minDate > maxDate`, invalid rating scale, and invalid opinion scale are rejected.
- Question/option/definition limits and the serialized-size limit.
- Array order is preserved with no `position` duplication.
- Duplicate cloning regenerates question and option IDs while preserving structure/order.
- Migration rejects unsupported/missing versions and returns the current shape for v1.
- Registry module has no React/server-only/node imports (can be checked by reviewing imports and, if practical, a lint guard).

### Database integration tests

PostgreSQL-backed behavior is security- and correctness-sensitive, so add a small integration suite when the database is available:

- Add a Vitest alias that stubs `server-only` in the Node test environment and load `.env` in test setup. Do not remove `server-only` guards from production modules.
- Gate the suite on an explicit environment flag (for example `RUN_DB_INTEGRATION_TESTS=1`) so ordinary `pnpm test` stays deterministic.
- Create temporary users/workspaces/members/forms with real foreign keys and clean them up.
- Verify the migrated database has both columns and that every existing form has a valid v1 definition.
- Verify `createForm` seeds the canonical definition and revision 0.
- Verify read success, invalid stored definition failure, and no data rewrite on read.
- Verify save increments revision/updatedAt, persists, and returns the validated definition.
- Verify stale revision conflict leaves the row unchanged.
- Verify editor/admin/owner save, viewer denial, non-member denial, and cross-workspace denial.
- Verify archived forms can be edited and published/closed rows are rejected (seed the status directly for the test).
- Verify duplicate deep-copies with fresh IDs, revision 0, and unchanged source.
- If PostgreSQL is unavailable, report these as `BLOCKED`, not passed.

### Playwright tests

- A new form detail page shows the real empty structure state and no editing controls.
- Seed a valid definition through an e2e-only database fixture (using the shared schema and the test database; never a production endpoint) and assert the ordered summary, type names, required indicator, and layout.
- Duplicate the seeded form and assert the copy shows the same structure while the source is unchanged.
- Keep the existing 14 browser journeys green; update only assertions affected by the new copy.
- Verify the summary at mobile width and that no duplicate global status landmark was introduced.
- Do not add a production test-only endpoint to seed definitions.

### Required project checks

Run and report the actual result for:

| Check                   | Command                                                    |
| ----------------------- | ---------------------------------------------------------- |
| Formatting              | `pnpm format:check`                                        |
| Typecheck               | `pnpm typecheck`                                           |
| Lint                    | `pnpm lint`                                                |
| Unit tests              | `pnpm test`                                                |
| DB integration (if DB)  | `RUN_DB_INTEGRATION_TESTS=1 pnpm test` (or equivalent)     |
| E2E                     | `pnpm test:e2e`                                            |
| Build                   | `pnpm build`                                               |
| Database sanity         | `pnpm db:check`                                            |
| Migration               | `pnpm db:generate` then review and `pnpm db:migrate`       |

Inspect the generated migration SQL and the final staged diff. Do not run destructive database commands or production `db:push`.

## Implementation sequence

1. Reinspect branch, working tree, forms schema/service/policy, form detail page, tests, migration history, and installed versions.
2. Define limits, canonical defaults, and the envelope schema.
3. Implement the registry helper, the 13 entries, default factories, and the discriminated union; verify type narrowing.
4. Add factories (empty definition, create question, clone for duplicate) and the version/migration module.
5. Add the JSONB/revision columns, generate and review the migration, then apply it to a safe development database. Project list queries so they do not load definitions.
6. Add authorized `getFormDefinition`/`saveFormDefinition` with revisioned writes and extend error codes.
7. Update form creation to seed the canonical definition and duplicate to copy the structure with fresh IDs.
8. Add the read-only structure summary and update the stale "metadata only" copy.
9. Add unit tests, the gated database integration suite, and Playwright coverage.
10. Update README with the definition contract, schema version, revision semantics, archive/draft limits, and the fact that publishing/rendering are not available.
11. Run all checks, review the security/diff/migration paths, and report actual outcomes.

## Risks and open implementation details

- **Registry typing:** Deriving a Zod discriminated union from a registry can require careful tuple typing. Verify Zod 4 behavior and keep the union derived rather than casting away type safety. Do not duplicate the union by hand.
- **Migration default drift:** The database default and code factory can diverge. Test equality and prefer explicit seeding in `createForm` so new rows use the code factory.
- **Draft incompleteness vs validation:** If the draft schema becomes too strict, autosave in MVP-10 will reject half-typed input. Keep completeness rules out of v1; only enforce structural and internal consistency.
- **Future fields:** Strict schemas mean a new field requires a schema-version bump and migration. Do not use `.passthrough()` or undocumented extension keys to avoid that discipline.
- **Duplicate identity:** Regenerating IDs is intentional. Do not reuse source IDs across forms, even though responses do not exist yet. When conditional logic or cross-question references are added, cloning must remap every reference to the regenerated IDs.
- **Publish boundary:** Do not simulate publishing. Definition editing for published forms and immutable snapshots are MVP-16 concerns.
- **Large JSON:** JSONB is appropriate for the definition, but a 256 KiB cap and bounded question/option counts are required to protect request bodies, parsing, and rendering.
- **Corrupt stored data:** A bad row may exist after manual changes or a future deploy. Fail closed on read and never silently overwrite it.
- **Server-action payload limits:** MVP-07 has no editor, but the save service must still enforce its own size limit when MVP-08 adds the action.
- **Database availability:** Local PostgreSQL may be unreachable. Report DB-backed verification honestly.
- **Prerender behavior:** Keep the dynamic detail page `instant = false`; do not make definition data part of a static shell.
- **Test infra:** The `server-only` stub must exist only in the Vitest configuration. It must not weaken production bundling or allow client code to import server modules.

## Definition of done

- Every form has a validated, versioned draft definition with a revision, including all pre-existing forms.
- The 13 initial question types are registered with schemas and valid defaults; unknown types and malformed input fail safely.
- Authorized members can read the definition and the read-only structure summary; authorized editors can save through the service.
- Saves are workspace-authorized, transactionally revision-checked, size-limited, and atomic.
- Duplicate copies the structure with fresh IDs and revision 0.
- No builder UI, publishing, public route, version snapshot, logic, answer validation, or response work is included.
- The tracked migration is reviewed/applied without data loss; no `db:push` is used.
- Unit, database integration (or honestly reported as blocked), and browser tests cover normal behavior, invalid input, permissions, tenant isolation, versioning, and duplicate behavior.
- Formatting, typecheck, lint, tests, build, database check, and migration outcomes are actually reported.
- README and the form detail copy describe the draft-definition boundary accurately.
- No critical acceptance criterion or required check is failing.

## Next MVP

MVP-08 introduces the Form Builder UI against this contract: question palette, editor shell, adding/removing/selecting questions, and a Server Action that calls `saveFormDefinition`. It should not need to change the v1 envelope or the registry architecture. MVP-09 adds type-specific configuration panels; MVP-10 adds builder state, undo/redo, autosave, and conflict UX on top of `definition_revision`; MVP-16 adds publishing and immutable versions.

---

**End of MVP-07.**

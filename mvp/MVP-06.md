# MVP-06: Forms CRUD & Form Lifecycle

## Status

Implemented on `feat/mvp-06-forms-crud` (2026-12-06). Verification passed: typecheck, lint, unit tests (43), formatting, production build, database connection check, and Playwright (14). No dependencies were added; existing Drizzle, Zod, Next.js Server Actions, and UI components cover the scope.

## Objective

Add workspace-scoped form records and the first authenticated form-management experience. A workspace member with the appropriate role can create, view, edit, duplicate, archive, restore, and delete forms. The forms list is backed by PostgreSQL data, supports basic search and status filtering, and never displays fabricated forms or metrics.

This MVP establishes the form metadata and lifecycle foundation. It does not create the form-definition/question schema or a builder. Publishing and public response collection are deferred until definitions can be validated and a public renderer exists.

## Mandatory context

Before implementation, read:

1. `PLAN.md`, especially §§3, 5, 6, 23–25, 27–30, and 33.
2. `AGENTS.md`, especially security, form-engine, database, validation, frontend, and testing standards.
3. `mvp/MVP-02.md` for schema and migration conventions.
4. `mvp/MVP-04.md` for the workspace membership and authorization contract.
5. `mvp/MVP-05.md` and the shipped implementation for the dashboard shell, active-workspace resolver, navigation registry, UI primitives, and test conventions.
6. Relevant architecture decisions and the current schema, migration history, and Git state.
7. Current official Drizzle, Next.js, and Zod documentation through Context7 before relying on library APIs. The installed `drizzle-orm` and `drizzle-kit` versions are prereleases; verify their exact supported syntax at implementation time.

The implementation must preserve the single Next.js application, use forward-only migrations, and keep workspace authorization in server-side services. If the existing repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-02 through MVP-05 establish PostgreSQL, Drizzle migrations, Better Auth sessions, workspace roles, active-workspace resolution, and an authenticated dashboard shell.
- The existing database has users, workspaces, workspace memberships, and invitations. It has no `forms`, `form_versions`, or `responses` table.
- The dashboard navigation contains only destinations that already exist. MVP-06 adds the first real Forms destination.
- The project already has Drizzle ORM/Kit, PostgreSQL, Zod, React Hook Form, shadcn/ui primitives, Lucide icons, Vitest, and Playwright.
- MVP-07 owns the validated form-definition schema and question registry. MVP-16 owns actual publishing and public URLs. MVP-17 owns response submission.

The implementer must verify this baseline against the active branch before beginning work.

## Product decisions

1. **Forms always belong to one workspace.** Every read and mutation is scoped by a workspace membership revalidated on the server. The active-workspace cookie is only a selection preference.
2. **Role policy is explicit.** OWNER and ADMIN can perform all MVP-06 form operations. EDITOR can list, view, create, edit, and duplicate. VIEWER can list and view only. Service checks enforce these capabilities regardless of UI visibility.
3. **MVP-06 creates metadata-only drafts.** Forms have a title, optional description, globally unique future public slug, status, workspace, creator, and timestamps. The draft definition, layout, theme, and form settings are not introduced before MVP-07/11 define their contracts.
4. **The database stores the full canonical lifecycle enum.** Status values are `DRAFT`, `PUBLISHED`, `CLOSED`, and `ARCHIVED`, matching PLAN.md. MVP-06 creates forms as `DRAFT` and implements archive/restore. `PUBLISHED` and `CLOSED` are reserved and cannot be set through MVP-06 because there is not yet a validated definition or public renderer.
5. **Publishing is not simulated.** There is no publish button that merely flips status, no public form endpoint, and no published snapshot in this milestone. MVP-16 implements publish/close/reopen together with validated snapshots and public URLs.
6. **Archive is reversible and does not free the slug.** Archived forms are excluded from the default list and appear through an archived filter. Restore returns them to `DRAFT`.
7. **Delete is permanent and explicit.** The owner/admin must confirm deletion. A form outside the caller's authorized workspace is indistinguishable from a missing form. The product must explain the permanent action before submission.
8. **Duplicate creates a new draft identity.** It copies supported metadata only, gets a fresh UUID and unique slug, and has no publication state. Definition copying is added when the definition schema exists.
9. **Form slugs are globally unique.** This follows PLAN.md's `forms.slug` uniqueness and the planned `/api/public/forms/:slug` lookup. Normalize slugs to lowercase ASCII words separated by single hyphens; enforce uniqueness in PostgreSQL. Conflict errors must not disclose another workspace's form or owner. MVP-16 finalizes how this slug appears in public URLs.
10. **The dashboard stays honest.** The Forms page may show real form counts and empty states. It must not show response counts, conversion rates, activity, or charts until those records exist.
11. **Mutations remain within the modular monolith.** UI mutations use Server Actions; pages and actions call the forms service. No duplicate business rules in components, route handlers, or client state.

## Scope

### Included

- A forward-only migration and Drizzle schema for the initial `forms` table.
- Zod schemas and server-side services for form inputs, permissions, queries, and lifecycle transitions.
- Authenticated `/forms` list and `/forms/[formId]` metadata-management page inside the existing `(dashboard)` route group.
- Create, view, edit title/description/slug, duplicate, archive, restore, and permanently delete operations.
- Search by title/description, filter by active/archived status, stable sorting, and bounded pagination.
- A Forms item in the dashboard navigation registry and a clear empty state with a create-form action.
- Role-specific UI controls backed by matching server-side authorization.
- Unit, database integration, and Playwright tests for behavior, validation, role permissions, and tenant isolation.
- README documentation for the Forms area, metadata-only draft limitation, and lifecycle boundaries.

### Excluded

- Form-definition JSON, question records, question registry, question validation, layout/theme/settings, or builder UI. These belong to MVP-07 onward.
- Publishing, closing, reopening, public slugs/routes, public form rendering, snapshots, and responses. Publishing and public URLs belong to MVP-16; submissions belong to MVP-17.
- Templates, analytics, response metrics, response export, file uploads, conditional logic, notifications, and billing.
- REST or developer API endpoints. MVP-06 is an authenticated application UI backed by Server Actions and server modules. Public and external API work belongs to later MVPs.
- TanStack Query, client-side server-state caching, real-time synchronization, or autosave.
- Workspace management changes or changes to the established active-workspace cookie contract.

## Roles and form capabilities

| Capability | OWNER | ADMIN | EDITOR | VIEWER |
|---|---:|---:|---:|---:|
| List forms in a workspace | Yes | Yes | Yes | Yes |
| View form metadata | Yes | Yes | Yes | Yes |
| Create a form | Yes | Yes | Yes | No |
| Edit title, description, and slug | Yes | Yes | Yes | No |
| Duplicate a form | Yes | Yes | Yes | No |
| Archive or restore a form | Yes | Yes | No | No |
| Permanently delete a form | Yes | Yes | No | No |
| Publish, close, or reopen | Deferred to MVP-16 | Deferred to MVP-16 | Deferred to MVP-16 | Deferred to MVP-16 |

These capabilities are a new forms policy and must be enforced by forms services. Do not infer permissions from a role value sent by the browser or from hidden controls. Reuse the authenticated session and membership patterns already established; avoid weakening workspace-management policy.

## Data model and migration requirements

### Initial `forms` table

Add only fields required for MVP-06 and the agreed lifecycle metadata:

- `id`: database-generated UUID primary key.
- `workspace_id`: required foreign key to `workspaces.id` with `ON DELETE RESTRICT`. Workspace deletion must not silently erase forms; an owner must delete forms explicitly first.
- `title`: required, trimmed text.
- `description`: nullable text.
- `slug`: required, normalized text with a global unique constraint.
- `status`: required PostgreSQL enum with `DRAFT`, `PUBLISHED`, `CLOSED`, and `ARCHIVED`; default `DRAFT`.
- `created_by`: required foreign key to `user.id`; preserve attribution and do not cascade-delete forms if a user row is ever removed.
- `created_at` and `updated_at`: timezone-aware timestamps using repository conventions. Application updates must refresh `updated_at`; do not claim `$onUpdate` is a database trigger.
- `published_at`: nullable timestamp retained from PLAN.md's form metadata contract. No MVP-06 operation sets it; MVP-16 owns writes to this field.

Do not add `draft_definition`, `published_version_id`, a `form_versions` table, response tables, or a `deleted_at` column in this milestone. MVP-07 and MVP-16 own the definition and version contract; MVP-17 owns response references. Do not represent arbitrary JSON as a production form definition before its Zod schema exists.

### Constraints and indexes

- Unique global index on `forms.slug`.
- Indexes that support actual list queries, at minimum workspace scoping and the selected status/sort patterns. Avoid speculative indexes and duplicate indexes.
- Foreign keys and not-null constraints for workspace and creator.
- A database check may constrain allowed lifecycle states only if compatible with the PostgreSQL enum; transition validity remains a service rule.
- Preserve all existing data and migration history. Generate and review a tracked migration. Never use `db:push` as the production workflow.
- Because the workspace FK restricts deletion, update the owner-facing workspace deletion error to explain that forms must be deleted first. Test that a blocked deletion leaves both workspace and forms intact. This is a deliberate data-preservation extension to MVP-04's workspace deletion flow.

## Architecture and route plan

Use the established single-app structure and create files only when they own a real responsibility. Expected locations:

```text
src/
├── app/(dashboard)/forms/
│   ├── page.tsx                  # authorized list and empty state
│   ├── [formId]/page.tsx         # authorized metadata view/edit
│   └── actions.ts                # UI mutation boundary and redirects
├── components/shell/nav-items.ts # add the real Forms route
├── features/forms/
│   ├── components/               # focused list, editor, and lifecycle controls
│   └── form-access.ts             # pure role-capability rules if useful
└── server/modules/forms/
    ├── forms.service.ts           # authorization, business rules, transitions
    ├── forms.schemas.ts           # shared Zod input schemas
    ├── forms.types.ts             # exported module-specific types if needed
    └── forms.queries.ts           # only if reusable queries have a real boundary
```

Add `src/server/db/schema/forms.ts` and export it from the schema index. Extend relations only where the project uses them. Keep business rules in the server module, not in Server Actions or React components. Do not introduce repository classes or a separate forms package.

### URL and navigation behavior

- `/forms` lists forms for the validated active workspace.
- `/forms/[formId]` reads and edits metadata only. UUIDs are not authorization credentials.
- Creating a form redirects to its metadata page or returns to `/forms` with an accessible success state.
- Duplicate creates a new draft and lands on that draft's metadata page.
- Archive and restore return to the list or detail page with clear feedback.
- Delete requires an explicit confirmation and returns to `/forms`.
- Every link in the new UI resolves to a real MVP-06 or existing destination. Do not add Builder, Responses, or Analytics links yet.

## User journeys and acceptance criteria

### 1. Forms list

1. An unauthenticated visitor to `/forms` is redirected through the existing dashboard session boundary to `/login`.
2. An authenticated user sees only forms in the validated active workspace.
3. Forms are sorted deterministically by `updated_at` descending, with a stable ID tie-breaker; pagination is bounded and does not return every workspace row at once.
4. Search matches title and description without allowing SQL wildcard or query input to alter SQL structure.
5. Active and archived filters behave as documented. Archived forms do not appear in the default active list.
6. Empty workspace and empty search results have distinct, accessible messages. Only roles with create permission see the create action.
7. No fake rows, response counts, charts, or activity items are displayed.

### 2. Create and edit

1. OWNER, ADMIN, and EDITOR can create a draft form in the active workspace; VIEWER cannot.
2. New forms receive a stable UUID, `DRAFT` status, authenticated `created_by`, normalized unique slug, and database timestamps.
3. A form's title is required and trimmed; title, description, and slug have explicit length/control-character validation at the server boundary.
4. Slugs normalize consistently, reject malformed values, and remain globally unique. The product does not serve the slug in this milestone; any route-specific reserved values are defined in MVP-16. A conflict gives a useful generic correction message without disclosing another tenant's form.
5. An authorized editor can update only supported metadata. Updating the title may suggest a slug but must not silently overwrite a user-edited slug.
6. Invalid input produces field-level errors and leaves the database unchanged.
7. Repeated submits or network retries do not create duplicate records unintentionally; use a clear form-submit lifecycle and database uniqueness as the final integrity boundary.

### 3. Duplicate

1. OWNER, ADMIN, and EDITOR can duplicate a form only when they are members of its workspace.
2. The duplicate has a new ID, unique slug, `DRAFT` status, current actor as creator, fresh timestamps, copied title/description metadata, and no published state.
3. Duplicating an archived form produces a normal active draft.
4. Concurrent slug collisions are handled safely by retrying generated candidates or returning a generic conflict; the database unique constraint remains authoritative.

### 4. Archive, restore, and delete

1. Only OWNER and ADMIN can archive, restore, or permanently delete a form. The service rechecks role and membership for every operation.
2. Archive changes `DRAFT` to `ARCHIVED`; restore changes `ARCHIVED` to `DRAFT`. Unsupported or repeated transitions fail safely and do not change `updated_at` unnecessarily.
3. Archived forms remain in the database, remain available to authorized workspace members, and keep their reserved slug.
4. Permanent deletion requires a deliberate confirmation signal and an explicit UI confirmation. A missing form and a form outside the user's authorized workspace do not reveal tenant data.
5. No lifecycle action in MVP-06 sets `PUBLISHED` or `CLOSED`, changes `published_at`, serves a public URL, or accepts responses.
6. Deleting a workspace with forms is blocked safely, leaves the workspace/forms intact, and gives its owner an actionable message to delete forms first.

### 5. Workspace isolation and permissions

1. Every list, search, read, and mutation derives the actor from a verified Better Auth session.
2. Every operation resolves current membership and role server-side. Client-provided `workspaceId`, role, creator, status, or owner values cannot grant access.
3. Forged, stale, or cross-workspace form IDs do not disclose form title, slug, metadata, or existence.
4. A removed member loses access on the next request, including access to an already-open form detail URL.
5. Directly invoking Server Actions with invalid or unauthorized inputs is denied even when the relevant button is hidden in the UI.

### 6. Accessibility and responsive UI

1. Forms list, filters, search, editor, and confirmation controls have labels, visible focus styles, and keyboard-operable behavior.
2. Success and error messages are announced without introducing duplicate global status landmarks in the persistent dashboard shell.
3. The list and metadata page work at the supported mobile and desktop widths without horizontal overflow.
4. Loading, empty, invalid, success, and failure states are represented.

## Security requirements

- Scope all form queries by a server-validated workspace membership; never trust the active-workspace cookie by itself.
- Enforce OWNER/ADMIN/EDITOR/VIEWER rules in server-side forms services for every operation.
- Use Zod at Server Action boundaries and again in the service where needed; TypeScript types are not runtime validation.
- Use parameterized Drizzle queries and database constraints for uniqueness/references.
- Treat form IDs and slugs as untrusted input. Never use a slug to expose a form in this MVP.
- Return consistent not-found/forbidden behavior that does not leak cross-workspace form data.
- Render titles/descriptions as text. Do not render user content as HTML.
- Do not log user content, credentials, tokens, or sensitive metadata.
- Require deliberate confirmation for permanent deletion. Do not add public routes or expose draft metadata publicly.
- Revisit deletion semantics before adding versions or responses; preserve records needed by published forms/responses in later MVPs.

## Dependency decision

### Add no new runtime or development dependencies

The current project already includes the required tools:

- Drizzle ORM and Drizzle Kit for schema, queries, and tracked migrations.
- PostgreSQL and `pg` for storage.
- Zod for server input validation.
- React Hook Form and `@hookform/resolvers` for the metadata editor where client validation is useful.
- Existing shadcn/ui primitives and Lucide icons for the list, form controls, and confirmation UI.
- Next.js Server Actions for dashboard mutations.
- Vitest and Playwright for tests.

Do not add `slugify`, `nanoid`, `drizzle-zod`, TanStack Query, or a toast package for this MVP. Slug normalization and collision handling are small domain rules; UUID generation is already provided by PostgreSQL. Keep authoritative validation in the existing Zod schemas and error feedback in the established accessible UI patterns. If implementation discovers a concrete missing capability, document it and justify the package before adding it.

Recheck compatibility against the installed versions and current Context7 documentation during implementation. Do not upgrade or downgrade the existing dependency set as part of MVP-06 without a demonstrated compatibility requirement.

## Testing and verification

### Vitest unit tests

- Form input normalization, title/description limits, slug parsing, and malformed data.
- Role-capability policy for every role and operation.
- Allowed and rejected state transitions, including the explicit publish/close deferral.
- Generated slug behavior and duplicate metadata defaults.
- Search/filter parser behavior and pagination bounds.

### Database integration tests

When PostgreSQL is available, use real database behavior to verify:

- Migration creates the intended table, enum, indexes, and foreign keys without changing existing records.
- A form belongs to exactly one workspace and has a valid creator.
- Global slug uniqueness is enforced, including concurrent create/duplicate collision behavior.
- Workspace-scoped list queries, search, status filtering, sort order, and pagination.
- Create, update, duplicate, archive, restore, and delete behavior.
- Role and cross-workspace checks for each service operation.
- Workspace deletion behavior matches the explicitly selected FK policy.

Do not claim database tests passed when the configured PostgreSQL database was unavailable.

### Playwright tests

- Unauthenticated access redirects to login.
- OWNER creates, edits, duplicates, archives, restores, and confirms deletion of forms.
- EDITOR can create/edit/duplicate but cannot archive/delete.
- VIEWER can list/view but cannot mutate by UI or direct action invocation.
- Search and status filters update the real list.
- A second workspace's form is not visible or accessible by guessing its ID.
- Empty states and mobile layout are usable and accessible.
- Existing dashboard, authentication, workspace, and invitation flows continue to work.

Tests must use real authorization and database behavior; do not stub away tenant isolation.

### Required project checks

Run and report the actual result for:

| Check | Command |
|---|---|
| Formatting | `pnpm format:check` |
| Typecheck | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration | `pnpm test` |
| E2E | `pnpm test:e2e` |
| Build | `pnpm build` |
| Database sanity | `pnpm db:check` |

Also verify the forward migration against a safe development/test database and inspect the final staged diff. Do not run destructive database commands or production `db:push`.

## Implementation sequence

1. Reinspect branch, working tree, routes, auth/session helpers, schema, migration history, workspace delete behavior, UI components, and test database setup.
2. Confirm the form permission matrix and workspace foreign-key deletion policy against MVP-04 and current code. Stop and report any conflict before changing existing guarantees.
3. Define forms Zod schemas, types, and pure role/state-transition policy.
4. Add the initial forms table and relations, generate a forward migration, review its SQL, and verify it on a safe database.
5. Implement server queries/services for listing, metadata edits, duplicate, archive/restore, and delete. Keep each operation workspace-scoped and authorized.
6. Add the Forms list and metadata routes to the existing shell. Add only the Forms navigation entry and working MVP-06 links.
7. Implement Server Actions as thin authenticated/validated boundaries that call the service; revalidate affected paths and provide accessible outcomes.
8. Add unit and database integration tests, then Playwright coverage for roles and cross-workspace denial.
9. Update README and relevant documentation; run all required checks and review the migration/security paths.

## Risks and open implementation details

- **Publishing boundary:** MVP-06 includes canonical lifecycle states but cannot safely publish without MVP-07's schema and MVP-16's snapshot/public URL behavior. Do not make a status-only publish action.
- **Workspace deletion:** Forms restrict workspace deletion until the owner explicitly removes them. Preserve the records and provide an actionable error through the existing workspace-delete flow.
- **Global slug collisions:** A globally unique slug can conflict across tenants. Error feedback must not reveal who owns the conflicting slug; generated candidates should be retried safely.
- **Slug URL policy:** MVP-06 validates and uniquely stores the slug but does not serve it. MVP-16 finalizes public URL routing and any route-specific reserved words.
- **Role policy:** MVP-04 deliberately deferred form permissions. Keep the MVP-06 form matrix separate from workspace administration permissions and test every direct service/action path.
- **Concurrent updates:** MVP-06 does not introduce autosave or optimistic concurrency. Prevent silent overwrites in ordinary form submission; version/conflict handling belongs with builder autosave in MVP-10 unless a concrete metadata race requires a small version check.
- **Data retention:** Hard deletion is acceptable only for the current pre-response lifecycle and after explicit confirmation. Revisit it before forms gain published versions or responses.
- **Database indexes:** Add only indexes justified by real list and uniqueness queries; do not add full-text or trigram search infrastructure for the initial forms table.

## Definition of done

- Authorized users can create, list, inspect, edit, duplicate, archive, restore, and delete forms according to the documented matrix.
- All form data is isolated by authorized workspace membership at the server boundary.
- The schema and tracked migration preserve existing data and enforce required uniqueness and foreign keys.
- The Forms UI is responsive, accessible, real-data-backed, and integrated into the dashboard navigation.
- Publishing and responses remain unavailable until their definition/publication prerequisites are implemented.
- Unit, integration where available, and E2E coverage exercises normal paths, invalid input, failures, roles, and tenant isolation.
- Formatting, typecheck, lint, tests, build, and database checks have actual reported outcomes.
- README is updated and remaining limitations are documented.
- No critical acceptance criterion or required check is failing.

## Next MVP

MVP-07 introduces the versioned form-definition schema and question registry. It should attach a validated draft definition to the metadata records created here without changing the MVP-06 workspace isolation contract. MVP-16 later adds publishing, immutable versions, public URLs, and transitions into `PUBLISHED`/`CLOSED`.

---

**End of MVP-06.**

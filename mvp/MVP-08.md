# MVP-08: Form Builder UI

## Status

Implemented. The acceptance criteria are met and the required verification checks passed. See the delivery record below.

## Objective

Deliver the first real Form Builder workspace: an authenticated, workspace-scoped editor that loads a form's validated draft definition, lets authorized users compose the question list, and saves the draft definition through the existing MVP-07 service boundary. After MVP-08, a user can open a form, add questions from a palette, select and edit basic question content, reorder questions, duplicate/delete questions, and explicitly save the draft with revision-aware conflict handling.

This MVP turns the MVP-07 definition contract into a usable editing surface. It does not attempt to finish every builder concern. Question-type-specific configuration panels remain MVP-09. Undo/redo, autosave, dirty-leave guards, and retry UX remain MVP-10. Preview/rendering/publishing remain MVP-12+.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §7 (Form Builder), §8 (Question Types / common properties), §9.3 (renderer independence), §26 (definition contract), §28 (type-safety), §30 (accessibility/responsive), §31 (testing), and §33 (roadmap).
2. `AGENTS.md`, especially Form Engine, Frontend, Validation, Security, TypeScript, Testing, and Scope Management standards.
3. `mvp/MVP-07.md` and the shipped implementation: `src/lib/form-definition/*`, `src/server/modules/forms/forms.service.ts` (`getFormDefinition`/`saveFormDefinition`), `src/server/modules/forms/forms-policy.ts`, `src/features/forms/components/form-structure.tsx`, and `src/app/(dashboard)/forms/*`.
4. `mvp/MVP-05.md` / shell implementation for route-group conventions, `instant = false` on dynamic authenticated pages, sidebar behavior, and UI primitives.
5. Current code to inspect before editing: `src/app/(dashboard)/forms/[formId]/page.tsx`, `src/app/(dashboard)/forms/actions.ts`, `src/server/modules/forms/forms.schemas.ts`, `src/components/ui/*`, `package.json`, and `e2e/forms.spec.ts`.
6. Current official docs before implementation for the exact installed versions: Next.js App Router Server Actions/client forms, React 19 client component patterns, the current dnd-kit React API, and shadcn/ui/Base UI components used. If Context7 MCP is unavailable, use official documentation and report the limitation.
7. Relevant skills before implementation: `building-components`, `vercel-react-best-practices`, `web-design-guidelines`, and `shadcn` (and `next-cache-components-*` only if touching cache/route-loading behavior).

If the repository or PLAN conflicts with this document, report the conflict before changing scope or architecture.

## Current baseline (verify before coding)

- MVP-07 ships a validated `FormDefinition` (v1), a 13-type question registry, pure factories (`createEmptyFormDefinition`, `createQuestion`, `cloneFormDefinitionForDuplicate`), `migrateFormDefinition`, and size/consistency limits.
- `forms.service.ts` exposes authorized `getFormDefinition()` and `saveFormDefinition()` with `definition_revision` optimistic concurrency (`CONFLICT` / `INVALID_DEFINITION` / `FORBIDDEN` / `NOT_FOUND`).
- The form detail page (`/forms/[formId]`) is metadata-only plus a read-only `FormStructure` summary. There is no builder route, no definition-editing action, no drag-and-drop, and no builder state store.
- `dnd-kit` and `zustand` are not installed. The stack already includes React 19, Next 16, TypeScript strict, Zod 4, shadcn/Base UI primitives, Tailwind 4, Vitest, and Playwright.
- `forms.status` can be `DRAFT` or `ARCHIVED` in real flows; `PUBLISHED`/`CLOSED` remain reserved. `saveFormDefinition` already rejects published/closed edits.
- Existing E2E coverage creates/forms/archives/restores/deletes forms and verifies the read-only structure summary and seeded non-empty definition.

## Product decisions

1. **Builder route is a dedicated workspace page.** Add `/forms/[formId]/builder` inside the existing `(dashboard)` route group. Keep `/forms/[formId]` as the metadata/lifecycle page and add a clear "Open builder" action from it. Do not replace the detail page with the builder; metadata and lifecycle remain separate concerns.
2. **Manual save only in MVP-08.** The builder has an explicit Save action that sends the full normalized draft definition plus the last known `definitionRevision`. Autosave, debounce timers, periodic save, save-on-blur, and background retry are MVP-10. The UI must still make unsaved state obvious.
3. **Revision conflict is a first-class outcome.** A stale save must surface the server `CONFLICT` as an actionable error ("This form changed since it was loaded. Reload to get the latest version.") and must not overwrite server state. MVP-10 will add richer merge/retry UX; MVP-08 only needs safe, explicit handling.
4. **Minimal local editor state, no premature global store.** Use local React state/reducer in the builder client root for `definition`, `selectedQuestionId`, `lastSavedRevision`, `saveState`, and `error`. Do not add Zustand in MVP-08 unless implementation proves local state is insufficient; MVP-10 owns builder-store/undo-redo/autosave state. Do not store duplicated derived values.
5. **Registry-driven question creation.** The "add question" palette is generated from `questionRegistry` metadata (`type`, `displayName`, `description`). New questions are created only through `createQuestion(type)` so IDs/default configs remain canonical. Never branch on question type ad hoc in the builder shell except where a type-specific config panel would later plug in (and MVP-08 does not add those panels).
6. **Edit only common question fields.** The main editor supports question title, description, and required toggle for the selected question. It shows the question type label and read-only config summary where useful, but it does not expose type-specific config controls (option editing, min/max/date/rating controls, etc.). Those are MVP-09.
7. **Reorder uses dnd-kit with keyboard support.** Question reordering uses `@dnd-kit/core` + `@dnd-kit/sortable` (and `@dnd-kit/utilities` as needed) with pointer and keyboard sensors. Reorder updates array order only; it must not mutate IDs, regenerate questions, or persist a separate `position` field. Provide visible drag affordance and accessible labels.
8. **Builder actions are structural and predictable.** Support add question, select question, edit common fields, duplicate question, delete question, and reorder. Duplicating a question creates a new question ID; choice option IDs inside duplicated configs must also be fresh (use a pure helper in the definition module, not ad-hoc cloning in UI). Deleting the selected question selects the nearest remaining question or clears selection.
9. **Save goes through a Server Action to the existing service.** Add a builder save Server Action in `src/app/(dashboard)/forms/actions.ts` (or an adjacent builder-owned action file) that: requires session, resolves active workspace context, validates `formId`/revision input shape, calls `saveFormDefinition`, revalidates builder/detail paths, and returns a typed result. Do not expose a public API route. Do not duplicate authorization/validation logic outside the service.
10. **Editable only when the form is editable.** Builder load/save is allowed for `DRAFT` and `ARCHIVED` forms per existing service/policy (`update` capability + editable status). `VIEWER` gets read-only access denied by service (and the UI must hide/disable mutating controls). The builder page must handle `NOT_FOUND`/`FORBIDDEN` as not found / no access without leaking workspace existence.
11. **No fake preview/publish/logic/theme panels.** The builder may show form name/status and a link back to form details. Do not add Preview, Publish, Logic, Theme, Responses, or "coming soon" buttons that imply working features. A small static structure summary is acceptable only if it reflects real current definition state.
12. **Keep the renderer independent.** Builder components live under `src/features/form-builder/` (or equivalent feature folder) and may import `@/lib/form-definition`. The definition module must remain framework-agnostic. Do not move React components into `src/lib/form-definition`.
13. **No schema/migration changes unless a real gap is proven.** MVP-07 already added `draft_definition` and `definition_revision`. MVP-08 should not add tables/columns. If a missing index/constraint is discovered, document and handle as a separate, justified migration.

## Scope

### Included

- Builder route: `/forms/[formId]/builder` (authenticated dashboard route) with loading/error/not-found handling consistent with existing app patterns.
- Entry point from form detail/list: "Open builder" / "Edit structure" action visible to users who can update the form.
- Server-side page load that fetches form metadata + validated definition + revision through existing authorized services.
- Client builder workspace with three practical regions (responsive):
  - left: question palette / add-question list (from registry)
  - center: question canvas/list with selection, drag handle, duplicate/delete, and empty state
  - right (or below on mobile): selected question basic editor (title, description, required) and read-only type/config summary
- dnd-kit reorder with keyboard-accessible alternative.
- Pure helper(s) in `src/lib/form-definition/` for definition mutations used by builder (add/duplicate/remove/move/update question) so logic is unit-testable and not trapped in React components.
- Explicit Save action calling `saveFormDefinition` with expected revision; success updates local revision/save state; conflict/validation/permission errors are shown.
- Unsaved-changes indicator (local, in-page). Browser leave warning is optional only if trivial and non-buggy; do not build autosave/recovery.
- Unit tests for new pure definition-mutation helpers and any builder-state reducer/helper.
- E2E coverage for the core builder journey (add, edit, reorder or duplicate/delete as stable, save, reload persistence) and permission/conflict-safe behavior where feasible.
- README/mvp docs update only if needed for local workflow (no new env vars expected).

### Excluded

- Autosave, debounce save queue, save retry/backoff, offline draft recovery, or "last saved X ago" beyond simple local save state. MVP-10.
- Undo/redo history. MVP-10.
- Type-specific config editors (choices/options editor, min/max/placeholder/date/rating config controls). MVP-09.
- Form settings/theme/welcome/thank-you editors. MVP-09/MVP-11.
- Preview mode, public renderer, conversational/classic runtime, publish/close/reopen, version snapshots. MVP-12-MVP-16.
- Conditional logic UI or logic engine. MVP-20.
- Response/answer validation, submissions, analytics, templates, uploads, integrations, AI.
- New database tables/columns, public endpoints, or external API.
- Adding Zustand unless a documented, concrete need emerges during implementation (default: do not add).
- TanStack Query; no server-state cache layer is needed for this single-page editor.

## Architecture and file plan

Create only files with clear ownership. Expected shape:

```text
src/
├── app/(dashboard)/forms/
│   ├── [formId]/
│   │   ├── page.tsx                 # add builder entry point / summary link
│   │   └── builder/
│   │       ├── page.tsx             # server load: auth + workspace + form + definition
│   │       ├── loading.tsx          # optional skeleton
│   │       └── error.tsx            # optional route error boundary
│   └── actions.ts                   # add saveBuilderDefinitionAction (typed result)
├── features/form-builder/
│   ├── components/
│   │   ├── form-builder.tsx         # client root (state, DnD context, save)
│   │   ├── question-palette.tsx     # registry-driven add-question list
│   │   ├── question-canvas.tsx      # sortable question list / empty state
│   │   ├── question-editor.tsx      # selected question common-fields editor
│   │   └── builder-header.tsx       # title/status/save state/actions (optional split)
│   └── lib/                         # optional builder-only view helpers (no business rules)
├── lib/form-definition/
│   ├── mutations.ts                 # pure add/update/remove/move/duplicate-question helpers
│   ├── mutations.test.ts
│   └── index.ts                     # export new pure helpers
└── server/modules/forms/
    ├── forms.schemas.ts             # add save-definition action input schema (if needed)
    └── forms.service.ts             # reuse existing get/save; no auth rule changes
```

Tests (locations follow repo convention; keep deterministic):

```text
src/lib/form-definition/mutations.test.ts
src/server/modules/forms/forms.service.integration.test.ts   # extend only if service gap found
e2e/forms.spec.ts                                            # extend builder journey
```

Do not add a parallel "builder service" that wraps `forms.service` without value. Do not put authorization in client components.

## Data / contract changes

### Definition mutation helpers (pure, framework-agnostic)

Add small pure functions in `src/lib/form-definition/` (names flexible, behavior required):

- add question by type (appends; uses `createQuestion`).
- update question common fields by id (title/description/required) while preserving type/config/id.
- remove question by id.
- move question (oldIndex/newIndex) with stable IDs.
- duplicate question by id (new question UUID; cloned config; choice option IDs regenerated when present).

All helpers return a new `FormDefinition` value (no mutation of input), keep `schemaVersion` unchanged, and should be safe to validate with `formDefinitionSchema` in tests.

### Server action contract

`saveBuilderDefinitionAction` (name flexible) input:

- `formId` (UUID string, validated)
- `expectedRevision` (non-negative integer)
- `definition` (unknown JSON payload from client)

Behavior:

- require authenticated session.
- resolve active workspace context (same as existing form actions).
- call `saveFormDefinition(userId, workspaceId, formId, { definition, expectedRevision })`.
- on success: `revalidatePath('/forms')`, `revalidatePath('/forms/[formId]')`, `revalidatePath('/forms/[formId]/builder')`; return `{ ok: true, revision }`.
- on error: map `FormError` to safe user-facing codes/messages (`CONFLICT`, `INVALID_DEFINITION`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_INPUT`); do not leak internal details.

The action must accept only the minimum needed fields; never accept workspace IDs/roles from the client.

## UX behavior

### Builder page

- Header: form title, status badge, workspace context is already provided by shell; actions: Back to form details, Save.
- Save button states: disabled while save in flight; label reflects `Saving...` / `Save` / `Saved` (local) as appropriate.
- Unsaved indicator: visible when local definition differs from last saved snapshot/reference.
- Empty canvas: "No questions yet. Add a question from the palette." with a clear first action.
- Selected question editor empty state: "Select a question to edit its content."
- Mobile: palette/canvas/editor stack vertically or use tabs/accordion; no horizontal-only workflow.
- Keyboard: all interactive controls focusable; drag handles/buttons operable by keyboard; visible focus; no pointer-only delete/reorder.

### Question palette

- Lists all registered question types from `questionRegistry`.
- Each item shows display name and short description; clicking/pressing adds a question and selects it.
- Disable add controls while saving is optional; prefer allowing local edits but blocking concurrent save submissions.

### Question canvas

- Shows ordered questions with index, type label, title (or "Untitled question"), required badge.
- Controls per item: select, drag/reorder handle, duplicate, delete.
- Deleting uses a small confirm affordance only if needed; otherwise immediate delete is acceptable because MVP-10 adds undo/redo. Prefer a simple inline confirm or clear button label to avoid accidental clicks.

### Question editor (common fields)

- Title input (text), description textarea, required switch/checkbox.
- Read-only type label.
- Read-only compact config summary (e.g. option count, min/max presence) is allowed if derived from definition data; no config mutation.
- Changes update local definition immediately and mark dirty.

## Accessibility and UI quality

- Use semantic buttons/inputs/labels; no clickable divs.
- Every form control has an accessible name.
- Status/error/save feedback uses `role="status"` / `role="alert"` appropriately (avoid duplicate live-region noise).
- Drag-and-drop must have keyboard support via dnd-kit sensors and announce/label handles (e.g. "Drag to reorder question").
- Respect existing theme tokens, dark mode, and reduced-motion preferences where animations exist.
- Keep layout responsive at mobile and desktop widths; no overflow-hidden content loss.
- Do not introduce color-only meaning for errors/saved state.

## Security and validation

- All reads/writes go through server-side session + workspace membership + form policy checks.
- Do not trust `workspaceId`, role, form ownership, or revision from the client beyond passing the expected revision value to the service.
- Validate route params and action payloads with Zod.
- The action must treat `definition` as unknown and let `saveFormDefinition` / `migrateFormDefinition` reject invalid payloads.
- Render question text as plain text (React default escaping) — never `dangerouslySetInnerHTML`.
- Keep error messages generic for not-found/forbidden/invalid definition; do not expose raw Zod issues or database details to end users.
- Do not log definition contents or secrets.

## Dependencies

**Default: no new runtime dependencies except dnd-kit packages required for reorder.**

Add the current dnd-kit React integration (only because this milestone requires drag-and-drop):

- `@dnd-kit/react` — includes sortable hooks and depends on its DOM/sensor packages. Keyboard and pointer sensors are available by default.

Do not add Zustand in MVP-08 unless a concrete limitation is documented during implementation (MVP-10 is the planned owner). Do not add form-builder libraries, JSON-schema editors, rich text editors, or AI packages.

Install with `pnpm add ...` and commit the lockfile changes with the feature.

## Testing plan

### Unit (Vitest)

- `src/lib/form-definition/mutations.test.ts`:
  - add question appends a valid registry-created question and preserves existing IDs/order.
  - update question changes title/description/required only for target question.
  - remove question removes target and keeps others stable.
  - move question reorders without ID changes.
  - duplicate question inserts after source (or defined position), creates new question ID, clones config, and regenerates choice option IDs.
  - helpers do not mutate the original definition (immutability).
  - resulting definitions still parse with `formDefinitionSchema`.

- Extend schema/registry tests only if new helpers expose edge cases.

### Service / integration (Vitest, real DB when available)

- Existing `forms.service.integration.test.ts` already covers definition read/save/conflict/role isolation. Only extend if MVP-08 exposes a real service gap (e.g. helper integration not needed; action should stay thin).
- Do not add DB tests that duplicate existing saveFormDefinition coverage without value.

### E2E (Playwright)

Extend `e2e/forms.spec.ts` (or add `e2e/form-builder.spec.ts` if it stays focused) with a deterministic journey:

1. Sign up / create workspace context (existing helpers/flow).
2. Create a draft form.
3. Open builder from form details.
4. Add at least two question types (e.g. Short text + Multiple choice) via palette.
5. Edit a question title and mark required.
6. Reorder or duplicate/delete in a way that is stable in CI (prefer duplicate/delete + explicit order assertion; dnd-kit drag can be flaky—if used in E2E, use keyboard sorting or a deterministic helper path).
7. Save.
8. Reload builder page and assert persisted title/type/order/revision-backed state is visible.
9. Assert VIEWER cannot save/edit mutating controls (can be covered by existing role test extension or a focused new case).

Also keep/update the existing structure-summary assertion to remain true (builder link/text may change form detail copy).

If BrowserStack is requested for E2E in the environment used for implementation, run the same Playwright suite through the BrowserStack Playwright flow configured by the repo (`test:browserstack` / BrowserStack MCP guidance). Do not store credentials in code. If BrowserStack MCP tools are unavailable, use the configured SDK flow and report that tool limitation.

## Verification

Run from repo root (use actual package scripts):

```bash
pnpm install
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test
pnpm db:check        # report BLOCKED if DB unavailable
pnpm test:e2e        # or BrowserStack Playwright run when requested/available
pnpm build
```

Also run `pnpm db:check` / migrations status as appropriate if schema changed (none expected). If BrowserStack credentials/session are unavailable, report that E2E-on-BrowserStack is BLOCKED and run local Playwright if possible.

## Acceptance criteria

- A signed-in authorized workspace member can open a builder page for a draft/archived form they can access.
- The builder loads the real validated draft definition and revision for the active workspace form.
- User can add a question of any registered type from the palette; the new question has canonical defaults and a stable ID.
- User can select a question and edit title/description/required.
- User can reorder questions with keyboard-accessible DnD; order is reflected in saved definition.
- User can duplicate and delete questions; duplicated choice options get fresh IDs.
- Save persists the full definition through `saveFormDefinition` and increments revision.
- Reload shows the saved structure.
- Stale revision save shows a clear conflict error and does not overwrite newer data.
- Viewer/unauthorized users cannot mutate definitions (server-enforced; UI hidden/disabled).
- No public route exposes draft definitions.
- No autosave/undo/redo/publish/preview/logic/config-panel features are introduced.
- `format:check`, `typecheck`, `lint`, `test`, and `build` pass. E2E/DB checks pass or are explicitly reported as blocked with reason.

## Risks and mitigations

- **Scope creep into MVP-09/10:** resist adding option editors, autosave timers, or undo stacks. If needed, leave TODO comments only in docs/plan, not fake UI.
- **DnD flake in E2E:** prefer keyboard reorder or assert via save/reload of a deterministic order created by add/duplicate/move controls; keep Playwright steps stable.
- **Concurrent edit confusion:** revision conflict is surfaced clearly; no silent last-write-wins.
- **Large definitions:** service already validates size; UI should handle save error gracefully.
- **Mobile layout complexity:** stack regions and keep controls reachable; do not hide primary save/add actions.
- **Hydration/client boundary issues (Next 16 / React 19):** keep server page thin; pass serializable props; use client components only where state/events/DnD require them.

## Rollout / PR notes

- Commit in organized commits (e.g. plan/docs, definition mutation helpers + tests, builder UI + action, e2e/tests/docs).
- Do not commit secrets, `.env`, BrowserStack logs, or unrelated files.
- Include migration notes as "none" in the delivery report.
- Update MVP-08 status section with verification results after implementation.

## Delivery record

- Branch: `feat/mvp-08-form-builder`.
- Database: no schema or migration changes.
- Dependency: `@dnd-kit/react` 0.5.3, the current React integration with sortable hooks and default pointer/keyboard sensors. The previous core/sortable/utilities packages are documented as the legacy API.
- Documentation: Context7 and BrowserStack MCP tools were unavailable in this environment. Current official Next.js, React, dnd-kit, and BrowserStack documentation was checked directly; the repository's BrowserStack Node SDK ran the requested suite.
- BrowserStack build: [FormFlow MVP-08](https://automate.browserstack.com/dashboard/v2/builds/0dfdeb70422e4778dd94281f7970cbf8f973188f) — 16/16 passed on Windows 11 / latest Chrome.

| Check | Result |
| --- | --- |
| Formatting | PASS |
| Typecheck | PASS |
| Lint | PASS |
| Unit + database integration tests | PASS — 79 tests |
| Database connectivity | PASS |
| Local Playwright | PASS — 16 tests |
| BrowserStack Automate | PASS — 16 tests |
| Production build | PASS |

# MVP-13: Public Form Renderer

## Status

Implemented on `feat/mvp-13-public-renderer` (stacked on the UI/UX redesign branch). Verification: format, typecheck, lint, unit tests (122 passed, 16 DB-gated skipped by default), DB-gated suite (138 passed), database check, local Playwright (23/23, run twice), and production build — all PASS. BrowserStack Automate full run: 16/23 with remote socket-idle/latency failures concentrated in long builder journeys; focused remote reruns passed for the new public journey (after a hydration gate on Submit) and for the appearance/preview cases. No new packages (React Hook Form + Zod were already installed). Context7 was consulted for React Hook Form / zodResolver APIs; BrowserStack was driven through the project's SDK with credentials supplied via a private prompt (never written to the repo).

## Objective

A respondent can open a published form at its public URL, read it in the form's saved theme, enter answers into interactive controls, and submit through client-side validation that reports accessible, per-question errors. The same pure validation function will run again server-side in MVP-17. Drafts, closed forms, and unknown slugs are indistinguishable from outside.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §6.4 (publishing rules), §9 (rendering modes/requirements), §12.3–12.4 (public sharing, publishing validation), §13 (response lifecycle/security expectations), §23–26 (stack, structure, definition contract), §27 (public API note), and §33 roadmap.
2. `AGENTS.md`, especially Form Engine, Frontend, Validation, Security, Code Quality, and Testing standards.
3. `mvp/MVP-07.md` (definition contract), `mvp/MVP-11.md` (v2 themes), `mvp/MVP-12.md` (preview registry and publish-readiness), and `mvp/MVP-14.md` (what this milestone must hand to conversational rendering).
4. Current code: `src/features/form-renderer/*` (preview registry), `src/lib/form-definition/*` (schema, registry, publish validation), `src/server/db/schema/forms.ts`, `src/server/modules/forms/*`, `src/app/(dashboard)/forms/[formId]/preview/page.tsx`, and root layout/theme provider.
5. Verify installed Next.js App Router (public route group, `generateMetadata`, `notFound`) and React 19 controlled-input APIs against current official docs or Context7 if available.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-12 shipped a read-only preview registry (`src/features/form-renderer/question-renderer-registry.tsx`) with disabled controls, plus classic stacked and conversational step-through preview compositions. Preview components receive `{ question, theme }` and render no answer state.
- `forms` has `status` (`DRAFT/PUBLISHED/CLOSED/ARCHIVED`), a globally unique `slug`, `publishedAt`, and `draft_definition`. There is no `form_versions` table and no `published_version_id`; `PUBLISHED/CLOSED` cannot be produced by any application flow yet.
- There is no public route, no interactive respondent control, and no answer model or answer validation anywhere in the codebase.
- The dashboard builder now uses explicit Save (redesign follow-up); nothing in this milestone changes builder behavior.

## Product decisions

1. **Introduce the published-snapshot schema now; publishing later.** Add `form_versions` and `forms.published_version_id` exactly as PLAN §Forms specifies (`id`, `form_id`, `version_number`, `definition`, `published_at`, `created_at`, unique `(form_id, version_number)`). MVP-13 ships schema + loader only — no publish action, button, or version-creation code (MVP-16). E2E seeds snapshot rows directly in the database, following the existing seeded-definition pattern.
2. **Public URL is `/f/[slug]`.** A short, stable public path in a new `(public)` route group with no dashboard shell. It cannot collide with the dashboard `/forms/[formId]` route, and it avoids looking like an authenticated form-management URL. MVP-16 finalizes copy-link/share UX around the same slug.
3. **The loader is the only public data boundary.** `getPublishedFormBySlug(slug)` (server module) returns form title/description/slug plus the validated snapshot definition and version metadata — never workspace, user, draft, or revision data. It serves a row only when the form is `PUBLISHED` **and** `published_version_id` resolves to a snapshot whose definition passes current validation. Draft, closed, archived, unknown-slug, and corrupt-snapshot cases all collapse to the same generic not-found response. There is no draft fallback under any circumstance.
4. **One registry, two modes.** Refactor the MVP-12 preview registry into controlled components with `mode: "preview" | "interactive"`, optional `value`/`onChange`, and shared heading/description/required rendering. Preview keeps rendering disabled, valueless controls exactly as today (MVP-12 tests must stay green); the public renderer passes real answer state. Builder editors are never reused as respondent controls, and no second per-type component tree is created.
5. **Answers are typed values handled by React Hook Form with a generated Zod schema.** Per project standards, forms use React Hook Form + Zod — never hand-rolled `useState` validation. Add `src/lib/form-definition/answer-validation.ts` exporting the answer types, `buildAnswerSchema(definition)` (a Zod object schema generated from the definition's questions and per-type configs), and `validateAnswers(definition, answers)` implemented on top of that same generated schema (plus an unknown-key scan). The public form is a `useForm({ resolver: zodResolver(buildAnswerSchema(definition)) })` with one RHF `Controller` per question; MVP-17 calls `validateAnswers` server-side before persistence, so client and server can never drift. Answer shapes: string for text/email/phone/url/date inputs, `number | null` for number/rating/opinion, option-id string for single-choice/dropdown, option-id array for checkboxes, boolean for yes/no. Client validation is feedback only.
6. **MVP-13 public layout is the stacked baseline for both layout settings.** Welcome screen (when enabled) first, all questions with interactive controls, then Submit. Valid submission shows the thank-you screen with an explicit note that responses are not being collected yet (real submission is MVP-17; only test-seeded published forms can exist until MVP-16). Conversational public rendering is MVP-14; classic refinements are MVP-15. Both consume this registry and validator.
7. **Answers never leave the browser in this milestone.** No submission endpoint, no fetch, no localStorage/sessionStorage, no URL parameters, no logging of answer values. State lives in the public form's React Hook Form instance for the mounted page session only.
8. **Theme application reuses MVP-11 mappings.** The public page shell uses the snapshot theme through the shared helpers (`getThemeFontStack`, `getThemeFontSize`, `getThemeBorderRadius`) and validated colors only — no arbitrary CSS from definition data, no dashboard theme leakage (the respondent sees the form's theme, not the app chrome theme).
9. **Metadata comes from stored form metadata.** `generateMetadata` returns the form title and description (falling back to a generic description). No Open Graph images, analytics, or view tracking in this milestone (MVP-26).
10. **No new packages.** React Hook Form and `@hookform/resolvers` are already installed and are the standard for forms in this codebase; Zod covers email/url/date shape checks inside the generated schema. Phone validation is basic shape only; advanced/locale phone rules belong to MVP-21. No animation library in this milestone (see decision 11).
11. **Animation-ready architecture, no animation yet.** Future motion (a library such as Motion/GSAP, or WebGL accents via Three.js) is explicitly out of scope now, but the renderer must accept it later without restructuring: (a) registry controls stay pure presentational components driven by `value`/`onChange` — animation wraps them, never embeds in them; (b) the question-section wrapper (heading, description, error) is a separate component from the control, so a future motion wrapper can animate sections as units; (c) layout shells (`PublicForm` stacked now, conversational shell in MVP-14) own navigation/progress state separately from controls, and all state derivations stay pure functions in the definition lib (validator now, navigation machine in MVP-14) — animation phases will consume state, never drive it; (d) theme styling flows through the pure token-mapping helpers, so animated theme transitions can interpolate centrally. When an animation package is adopted (MVP-14+), it enters only inside `src/features/form-renderer/` layout/wrapper components — never in `src/lib/form-definition/` or control validation logic.

## Scope

### Included

- Forward migration: `form_versions` table, `forms.published_version_id`, unique `(form_id, version_number)`, supporting indexes; snapshots are append-only by application convention (no update/delete code paths).
- Server loader `getPublishedFormBySlug` with the published-only, validated-snapshot boundary and generic null/not-found semantics.
- Public route `/f/[slug]` in a `(public)` route group: server page with metadata, generic not-found page, themed standalone shell.
- Mode-aware interactive controls for all 13 question types in the existing renderer registry, preserving preview behavior.
- Pure answer types + `validateAnswers` covering required, type shapes, configured bounds, choice membership, and unknown-question detection, with unit tests per type.
- Public client form: answer state, submit-time validation with inline accessible errors and first-error focus, thank-you state with the not-collecting note, responsive/mobile layout.
- Unit tests, DB-gated loader integration tests, and Playwright coverage (published renders and validates; draft/closed/unknown slugs 404 identically; preview regression).
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Publishing/closing/reopening flows, version creation, publish button, share/copy-link UI (MVP-16).
- Submission endpoint, response persistence, response status/duration, rate limiting, duplicate protection (MVP-17); partial-response recovery (MVP-24).
- Conversational public navigation/transitions (MVP-14) and classic-layout refinements (MVP-15).
- Conditional logic evaluation in rendering or validation (MVP-20).
- Public REST API (`GET /api/public/forms/:slug`) — the server loader is internal in this milestone; an API surface arrives only when a consumer needs it (MVP-17/34).
- Analytics events, view/start tracking, notifications, embeds, custom domains (MVP-26+).
- Advanced validation beyond v1 config bounds (MVP-21), file uploads (MVP-23).
- Any change to builder, preview behavior, draft schema, or authorization policy.

## Data model

```text
form_versions
  id              uuid PK defaultRandom
  form_id         uuid NOT NULL FK -> forms.id ON DELETE CASCADE
  version_number  integer NOT NULL CHECK >= 1
  definition      jsonb NOT NULL ($type<FormDefinition>)
  published_at    timestamptz NOT NULL defaultNow
  created_at      timestamptz NOT NULL defaultNow
  UNIQUE (form_id, version_number)
  INDEX (form_id)

forms
  published_version_id uuid NULL (plain UUID, no FK — see below)
```

`published_version_id` deliberately has no foreign key: the forms ↔ form_versions cycle breaks Drizzle insert typing in the installed version, and the public loader inner-joins on this id, so a dangling value simply yields no form. Referential integrity is enforced by cascade on `form_versions.form_id` plus the loader join.

Generate one tracked forward migration and apply it locally. Existing forms (all drafts) are unaffected: `published_version_id` stays null and no snapshot rows are backfilled — there is nothing published to snapshot yet. Deleting a form cascades its versions; verify the `SET NULL` interplay in the integration suite's cleanup path.

## Architecture and file plan

```text
src/
├── server/
│   ├── db/schema/forms.ts                  # + formVersions, publishedVersionId
│   └── modules/forms/
│       ├── public-forms.service.ts         # getPublishedFormBySlug (server-only)
│       └── public-forms.service.integration.test.ts  # gated DB tests
├── lib/form-definition/
│   ├── answer-validation.ts                # NEW: answer types, buildAnswerSchema, validateAnswers
│   ├── answer-validation.test.ts           # NEW: per-type rule matrix
│   └── index.ts                            # exports
├── features/form-renderer/
│   ├── question-renderer-registry.tsx      # mode-aware controlled controls + section wrapper
│   ├── public-form.tsx                     # NEW: RHF useForm + zodResolver + Controllers
│   ├── preview-form.tsx                    # unchanged behavior, new registry props
│   └── preview-conversational.tsx          # unchanged
└── app/(public)/
    ├── layout.tsx                          # NEW: minimal standalone shell
    ├── not-found.tsx                       # NEW: generic unavailable page
    └── f/[slug]/page.tsx                   # NEW: loader + metadata + PublicForm
```

The public page is a server component: validate slug shape, call the loader, `notFound()` on null, then render `<PublicForm>` (client) with the serialized snapshot (title metadata separately for metadata/heading). No client fetching of form data.

## Answer model and validation contract

```ts
type AnswerValue =
  | string            // SHORT_TEXT, LONG_TEXT, EMAIL, PHONE, URL, DATE, MULTIPLE_CHOICE, DROPDOWN
  | string[]          // CHECKBOXES (option ids)
  | number | null     // NUMBER, RATING, OPINION_SCALE
  | boolean;          // YES_NO

type Answers = Record<string, AnswerValue>; // keyed by stable question id

type AnswerIssue = {
  questionId: string;       // or "" sentinel via separate code for unknown ids — see below
  code: AnswerIssueCode;
  message: string;
};

validateAnswers(definition, answers): { valid: boolean; issues: AnswerIssue[] }
```

Codes: `REQUIRED`, `INVALID_EMAIL`, `INVALID_URL`, `TEXT_TOO_SHORT`, `TEXT_TOO_LONG`, `NUMBER_RANGE`, `INTEGER_REQUIRED`, `DATE_RANGE`, `INVALID_CHOICE`, `DUPLICATE_SELECTION`, `SELECTION_TOO_FEW`, `SELECTION_TOO_MANY`, `RATING_RANGE`, `OPINION_RANGE`, `UNKNOWN_QUESTION`.

Rules:

- Missing answer (absent key, empty/whitespace string, null, empty array) counts as unanswered: `REQUIRED` if the question is required, otherwise no type checks run.
- Email: trimmed value must parse as an email (Zod). URL: trimmed value must parse as a URL (Zod). Phone: non-empty string shape only in this milestone.
- Text length: raw string length against non-null `minLength`/`maxLength`.
- Number: finite; `integer: true` requires an integer; bounds against non-null `min`/`max`.
- Date: `YYYY-MM-DD` shape plus inclusive `minDate`/`maxDate` bounds when present.
- Single-choice/dropdown: value must be one of the configured option ids. Checkboxes: every entry must be a configured option id, duplicates are `DUPLICATE_SELECTION`, count against non-null `minSelections`/`maxSelections`.
- Rating: integer within `1..scale`. Opinion scale: integer within `min..max`.
- Yes/no: must be boolean.
- Wrong runtime types (e.g. string where number expected) produce the type's range/shape code, never a throw — answers are untrusted input even from our own client.
- Keys in `answers` that match no question id produce one `UNKNOWN_QUESTION` issue each (MVP-17's server boundary relies on this). For unknown keys, `questionId` carries the offending key.

Messages are plain-language, include the question title (or "Untitled question"), and are safe to show respondents.

## Public page behavior

- Header: form title (h1), description when present. Welcome screen section when enabled, then questions, then Submit.
- Each question: title heading, description, required marker (text, not color alone), control bound to the answers record. Choice controls use real radiogroups/checkbox groups with option labels; rating/opinion render pressed-state buttons (`aria-pressed`) for the chosen value.
- Submit validates through the RHF zodResolver (the generated schema). On issues: inline error text per question wired with `aria-describedby` + `aria-invalid`, an error summary is not duplicated (inline only), and focus moves to the first invalid control in definition order. Errors clear/revalidate per RHF defaults (`mode: onSubmit`, re-validate on change).
- On success: replace the form with the thank-you screen (title/description) plus a muted note that responses aren't being collected yet. Nothing is sent anywhere.
- Layout setting is intentionally not honored yet: both `conversational` and `classic` render stacked in MVP-13 (MVP-14/15 own the public layouts). Preview is unaffected.
- Unknown question types cannot occur from validated snapshots; the registry still needs a fail-soft fallback so one bad question cannot crash the page (render an "unsupported question" notice) — defense in depth for MVP-17's server validator tests.

## UX, accessibility, and security

- All controls are native inputs/buttons with visible labels; option groups use `fieldset`/`legend` or `role="radiogroup"` with the question as label; errors are text plus `aria-invalid`, never color alone.
- Keyboard: native tab order follows definition order; rating/opinion button groups are tabbable buttons with `aria-pressed`; no keyboard traps.
- Mobile: single column, touch-sized targets (≥44px), no horizontal overflow at 390px.
- Security: slug is the only lookup key and the loader never falls back to drafts; identical generic 404 for unknown/draft/closed/archived/corrupt; snapshot definition is re-validated server-side before render; no workspace/user/revision fields leave the server; answers never touch storage, URLs, logs, or analytics.
- The public page must not be statically cached with private data — snapshots are public by design, but keep the route dynamic in this milestone (publishing/cache policy is MVP-16/38).

## Dependencies

**None new.** Existing React 19, Next.js 16, Zod 4, React Hook Form 7 + `@hookform/resolvers` (zodResolver), Drizzle, Tailwind/shadcn stack covers the milestone. Explicitly deferred: phone-number libraries (MVP-21 owns advanced phone validation), animation libraries such as Motion/GSAP/Three.js (future milestone; architecture stays ready per decision 11, packages enter only in the renderer feature), QR/embed/barcode packages (MVP-32).

## Testing plan

### Unit tests (Vitest)

- `answer-validation.test.ts`: per-type matrix — required vs optional empty; email/url shapes; text min/max length; number bounds + integer flag; date bounds; single-choice membership; checkbox membership, duplicates, min/max selections; rating/opinion ranges; yes/no boolean; wrong-runtime-type answers don't throw; unknown keys flagged; issue ordering follows definition order with unknown keys last.
- Existing schema/theme/publish-validation/builder suites unchanged and green.

### DB integration (gated, real PostgreSQL)

- `public-forms.service.integration.test.ts`: seeded draft returns null; published snapshot loads with validated definition; closed form returns null even with a snapshot row; unknown slug returns null; snapshot with corrupt definition returns null; loader result contains no workspace/user/draft fields; deleting a form cascades versions without FK errors.

### Playwright E2E (`e2e/public-forms.spec.ts`, new)

- Seed published form+snapshot via Pool (existing pattern): public page renders title, welcome, all question types present; fill valid answers; Submit shows thank-you + not-collecting note.
- Submit with a required field empty and an invalid email: inline errors visible, focus on first invalid control, still on form page.
- Draft form's slug → generic not-found content; unknown slug → same content; (seeded) closed form → same content.
- Mobile viewport: no horizontal overflow on the public page.
- Regression: MVP-12 preview journey and builder tests unchanged and passing.

### Required checks

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test
RUN_DB_INTEGRATION_TESTS=1 pnpm test
pnpm db:check
pnpm test:e2e
pnpm test:browserstack   # when credentials available; otherwise report BLOCKED
pnpm build
```

## Acceptance criteria

- `/f/[slug]` renders only published snapshots; drafts, closed/archived forms, unknown slugs, and corrupt snapshots all produce the identical generic not-found page.
- All 13 types have interactive controls bound to typed answers; preview rendering is behaviorally unchanged.
- `validateAnswers` covers every rule above with unit tests and is the single client/server contract MVP-17 will reuse.
- Submit shows accessible inline errors with first-error focus; valid submit shows thank-you with the not-collecting note; no network calls carry answers.
- No publish flow, submission endpoint, public API, conversational public layout, or logic behavior is introduced.
- Migration applies cleanly; all required checks pass or are explicitly reported as BLOCKED.

## Risks and mitigations

- **Schema ahead of publish flow:** `form_versions` exists before MVP-16 can write it — acceptable because the loader boundary and tests need real snapshots; guard against scope creep by shipping no version-creation code path.
- **Registry refactor regressions:** preview and public share components; keep MVP-12 E2E as the regression gate and mode props explicit (`preview` never binds state).
- **Slug enumeration:** identical 404s and no existence oracles; rate limiting of slug probing is deferred with submission hardening (MVP-17/38) and noted, not silently ignored.
- **Answer leakage:** no persistence/transmission in this milestone makes leakage surface minimal; tests assert no submission request fires.
- **Layout placeholder confusion:** stacked rendering for conversational-published forms is temporary until MVP-14; seeded forms only exist in tests until MVP-16.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-07/11/12/14, inspect the preview registry, forms schema, root layout, and installed Next.js/Zod APIs.
2. Add `form_versions` + `published_version_id` schema, generate/review/apply the migration.
3. Implement the public loader service with gated integration tests (published/draft/closed/corrupt cases).
4. Implement answer types + `validateAnswers` with the unit matrix.
5. Refactor the registry to mode-aware controlled controls; verify preview regression (unit + existing E2E).
6. Build the public route group, page, metadata, not-found page, and `PublicForm` client; wire submit validation states.
7. Add Playwright public journey (seeded published form) and 404-parity cases.
8. Update README and this delivery record; run full verification including BrowserStack when available.

## Definition of done

- Respondents can open a published form URL, answer every question type, and get accessible validation feedback — with drafts and unknown slugs indistinguishable.
- The snapshot schema, loader boundary, interactive registry, and pure answer validator exist exactly once for MVP-14/15/16/17 to build on.
- No publishing, submission, persistence, or public API behavior is introduced.
- Relevant tests pass or are accurately reported; documentation records final behavior and limitations.

## Delivery record

### Answer validation (single source of truth)

`src/lib/form-definition/answer-validation.ts` exports `buildAnswerSchema(definition)` — a Zod object schema generated per question — and `validateAnswers(definition, answers)` implemented on top of it (object-level refinement, because Zod skips per-field refinements for missing optional keys). Issues carry stable codes: `REQUIRED`, `INVALID_EMAIL`, `INVALID_URL`, `TEXT_TOO_SHORT`, `TEXT_TOO_LONG`, `NUMBER_RANGE`, `INTEGER_REQUIRED`, `DATE_RANGE`, `INVALID_CHOICE`, `DUPLICATE_SELECTION`, `SELECTION_TOO_FEW`, `SELECTION_TOO_MANY`, `RATING_RANGE`, `OPINION_RANGE`, `INVALID_ANSWER`, `UNKNOWN_QUESTION`. The public form consumes the schema via React Hook Form (`useForm` + `zodResolver` + one `Controller` per question); MVP-17 will call `validateAnswers` server-side. Per project standards, no hand-rolled `useState` validation is used for respondent answers.

### Renderer architecture (animation-ready, no animation packages)

`question-renderer-registry.tsx` now exports mode-aware controlled controls (`preview` | `interactive`) plus a separate `QuestionSection` wrapper (heading/description/required/error). Preview behavior is preserved (`PreviewQuestion` delegates with mode `preview`; `PreviewForm` became a client component because server rendering cannot pass DOM event handlers). Controls stay pure presentational components, layout shells own navigation/state, and all derivations remain pure functions in the definition lib — so a future motion/GSAP/Three.js layer can wrap sections/layouts inside `src/features/form-renderer/` without touching controls or validation. No animation dependencies were added.

### Published snapshot boundary

Migration `20261213180310_typical_night_thrasher` adds `form_versions` (unique `(form_id, version_number)`, cascade delete from forms) and a plain-UUID `forms.published_version_id` (no FK: the cycle breaks Drizzle insert typing in the installed version; the loader inner-joins, so dangling ids simply yield no form). `getPublishedFormBySlug` (React `cache()`-deduped) returns only title/description/slug + validated snapshot definition; drafts, closed/archived forms, unknown slugs, and corrupt snapshots all return null and render the identical generic not-found page at `/f/[slug]`. No publish/version-creation code exists yet (MVP-16).

### Public page behavior

Stacked baseline for both layout settings (conversational public arrives in MVP-14): themed shell from the snapshot theme, welcome screen when enabled, interactive controls for all 13 types, Submit gated on hydration (preventing pre-hydration native submission), inline errors wired via `aria-describedby`/`aria-invalid` with first-error focus, and a thank-you state noting responses are not collected yet. Answers live only in the RHF instance — no network calls, storage, or logging.

### Files changed

- `src/server/db/schema/forms.ts` + `drizzle/20261213180310_typical_night_thrasher/`: snapshot schema and migration.
- `src/lib/form-definition/answer-validation.ts` (+ test), `index.ts`: generated schema, typed answers, validator.
- `src/server/modules/forms/public-forms.service.ts` (+ gated integration test): published-only loader.
- `src/features/form-renderer/question-renderer-registry.tsx`: mode-aware controlled registry + section wrapper.
- `src/features/form-renderer/public-form.tsx` (new): RHF public form.
- `src/features/form-renderer/preview-form.tsx`: client component (server event-handler fix).
- `src/app/(public)/`: layout, generic not-found, `f/[slug]` page with metadata.
- `e2e/public-forms.spec.ts` (new): seeded published journey, validation errors, draft/unknown 404 parity, mobile overflow.
- `README.md`, this document.

### Dependencies and security

No new packages. Zod email/url/date checks run inside the shared schema; phone is basic-shape only (advanced rules MVP-21). The loader never falls back to drafts and returns no workspace/user/revision data; snapshot definitions are re-validated server-side before render; slug probing yields identical 404s (rate limiting arrives with submission hardening in MVP-17/38).

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS — 122 passed, 16 DB-gated skipped |
| DB-gated suite | PASS — 138 passed |
| Database sanity | PASS |
| Local Playwright | PASS — 23/23 (twice) |
| BrowserStack Automate | Full run 16/23 — remote socket-idle/latency failures in long builder journeys; focused reruns PASS for public journey (https://automate.browserstack.com/dashboard/v2/builds/2281234847d9220f91cec0daea12d8d0deed917a) and appearance/preview (https://automate.browserstack.com/dashboard/v2/builds/5b63991ce222dae1c26e36116bd413cd5318627b). Full run: https://automate.browserstack.com/dashboard/v2/builds/655dae09e880cacf73ed1e0904617d2829b8bf33 |
| Production build | PASS |
| Visual review | Playwright screenshots of the public page (desktop + mobile, dark preset) reviewed |

### Known limitations

- No way to publish from the UI yet (MVP-16); public forms exist only as seeded test data until then.
- Both layout settings render stacked publicly; conversational public experience is MVP-14, classic refinements MVP-15.
- Valid submit shows a thank-you state with a not-collecting note; real submission is MVP-17.
- Slug-probing rate limiting is deferred to MVP-17/38 hardening (identical 404s in the meantime).

## Next MVP

MVP-14 builds the conversational public experience (step navigation, progress, focus management, restrained transitions) on this registry, validator, and snapshot loader. MVP-15 refines the classic public layout. MVP-16 adds the publishing flow that creates the snapshots this milestone can already render.

---

**End of MVP-13.**

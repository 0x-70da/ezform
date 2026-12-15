# MVP-17: Response Submission Engine

## Status

Planned (against the shipped MVP-13–16 public renderer and publishing lifecycle). This milestone replaces the renderer's not-collecting placeholder with real, validated response submission: a public POST endpoint, persistence against the published snapshot version, and abuse controls. The responses dashboard/export stay in MVP-18/19.

## Product outcome

A respondent who completes a published form submits real answers. The server re-validates everything against the exact published snapshot that was rendered, stores one completed response tied to that snapshot version, and the respondent sees the form's thank-you screen. Invalid payloads are rejected with structured issues; unpublished forms cannot accept submissions at all.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §9.2 (renderer requirements), §13 (submission lifecycle, answer storage, submission security), §14 (responses — dashboard is MVP-18, not here), §27 (public API shape), and §33 roadmap.
2. `AGENTS.md`, especially Backend, Validation, Security, Database, and Testing standards. Business logic lives in server modules; Route Handlers stay thin.
3. `mvp/MVP-13.md` (loader boundary, `validateAnswers` contract), `mvp/MVP-16.md` (publishing/transitions), and the shipped `PublicForm`/conversational/classic shells' submit paths.
4. Current code: `src/features/form-renderer/public-form.tsx` (submit flow, hydration gate), `public-forms.service.ts`, `src/lib/form-definition/answer-validation.ts`, `src/server/db/schema/forms.ts`, `src/app/api/**` conventions in this repo.
5. Verify installed Next.js Route Handler and Drizzle insert APIs against current docs/Context7 if needed — no new library surface is expected.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- Published forms render at `/f/[slug]` (classic + conversational) over immutable snapshots; valid client submits currently land on a thank-you screen that explicitly says responses are not being collected yet. Publishing/closing/reopening is live (MVP-16).
- `validateAnswers`/`buildAnswerSchema` (MVP-13) already implement the full client validation contract with stable codes, including unknown-question detection.
- There is no `responses` table, no submission endpoint, and no rate limiting anywhere in the codebase. The public loader returns only public fields (title/description/slug/definition/version) — it does not expose form or version ids, which persistence needs.

## Product decisions

1. **Persist against the snapshot, never the draft.** A submission resolves the published snapshot exactly like the page loader (status `PUBLISHED` + `published_version_id` resolves + definition validates), then stores `form_id`, `form_version_id`, and `workspace_id` (denormalized from the form for dashboard queries) on the response row. Republishing later creates new versions; old responses stay attached to the version respondents actually saw.
2. **Server validation is authoritative and identical.** The submit service runs the same `validateAnswers` against the snapshot definition. Client schema validation is feedback only. Unknown question ids, wrong runtime types, out-of-range values, and missing required answers all reject — nothing is silently coerced or dropped except unanswered optional fields (see decision 4).
3. **Endpoint: `POST /api/public/forms/[slug]/responses`** (PLAN §27), thin Route Handler over a responses service module. Request JSON: `{ answers: Record<string, unknown>, startedAt?: string }`. Responses: `200 { ok: true }` on success; `404` generic for unknown/unpublished/closed/archived slugs (identical body — no existence oracle); `422 { issues }` for validation failures (same codes/messages as the client); `400` for malformed JSON or oversized bodies; `429` with `Retry-After` when rate-limited. No response body ever echoes stored answers, ids, or internal errors.
4. **Stored answers are normalized.** Persist only known question ids with non-empty values (same emptiness semantics as validation), in definition order. Unanswered optional questions are omitted rather than stored blank. `startedAt` is client-supplied mount time; the server computes `duration_seconds` clamped to `[0, 86400]` and ignores unparseable/future values (stored as null duration). `submitted_at` is always server time; `status` is always `COMPLETED` in this milestone (in-progress/abandoned lifecycle is MVP-24).
5. **Rate limiting is per-process fixed-window, honestly scoped.** A small pure limiter (slug + client IP key, e.g. 30/min and a higher hourly cap → `429`) lives in the responses module with an injectable clock for tests. It is explicitly per-process/in-memory (no Redis in this stack) — a documented MVP-17 limitation that MVP-38 hardening replaces with shared storage. Client IP comes from `x-forwarded-for` (first hop) falling back to `x-real-ip`; IPs are used only as limiter keys in memory, never stored or logged.
6. **Payloads are size-bounded.** The handler rejects bodies over 256 KiB (mirroring the definition cap) and non-JSON content before parsing. Answer values per question are bounded by the definition's own validation limits on the server.
7. **Client submit is one shared path.** `PublicForm` owns submission state (`submitting`, network/server error banner) for both shells: on RHF-valid submit it POSTs `{ answers, startedAt }` (startedAt captured at mount), disables further submission while in flight, keeps all answers on failure with an accessible error message and retry-by-resubmit, and on `200` swaps to the thank-you screen — **without** the not-collecting note (removed in this milestone). A `422` response (should not happen after client validation, but races/bypasses exist) maps issues back into RHF field errors via `setError` and focus-first-invalid.
8. **Loader extends internally, surface unchanged.** `PublishedForm` gains internal `formId`/`formVersionId` fields for the submit service; the page still passes only title/description/definition to the client component. No public API GET endpoint is added (the page is server-rendered; a JSON GET can arrive with a real consumer).
9. **No duplicate-submission protection beyond the rate limiter.** Each accepted POST is one response (PLAN: prevent duplicates "when applicable" — no identity exists for anonymous respondents in this milestone). Double-clicks are prevented client-side by the submitting state.
10. **No new packages, no email/analytics/webhooks.** Email notifications (MVP-28), analytics events (MVP-26), and partial responses (MVP-24) are untouched. `source_metadata` column exists per PLAN but MVP-17 stores `{}` — no user-agent/IP/referrer collection in this milestone (data minimization by default).

## Scope

### Included

- `responses` table + migration (status enum with PLAN values, answers JSONB, duration, submitted/started timestamps, indexes on `(form_id, submitted_at)` and `(workspace_id, submitted_at)`).
- `submitResponse` service: snapshot resolution, rate limiting, server-side `validateAnswers`, normalization, persistence, typed errors (`NOT_FOUND` / `VALIDATION_FAILED` with issues / `RATE_LIMITED`).
- Pure fixed-window rate limiter with unit tests (injectable clock).
- `POST /api/public/forms/[slug]/responses` Route Handler with size/content-type guards and the status/body mapping above.
- Client submit wiring in `PublicForm` (both shells): submitting state, server-error banner, 422→field-errors mapping, thank-you without the not-collecting note, `startedAt` capture.
- Integration tests (persistence, validation rejection, unpublished/closed rejection, normalization, duration clamping, rate limiting) and E2E (happy-path submit persists a row; invalid submit creates none; draft slug POST 404s).
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Responses dashboard, filtering, detail views, deletion, review flags (MVP-18); CSV export (MVP-19).
- Partial/in-progress responses, abandonment tracking, resume/recovery (MVP-24).
- Conditional logic effects on validation visibility (MVP-20 always renders/validates all questions; logic arrives later and must update both client and server validation together).
- Advanced validation (phone locales, regex patterns, uniqueness) beyond v1 config bounds (MVP-21); file-upload answers (MVP-23).
- Form-level response settings: max-response caps, open/close dates, password protection, one-response-per-user (MVP-25/MVP-30). `CLOSED` status remains the off-switch.
- Shared/distributed rate limiting, bot challenges/CAPTCHA, IP storage (MVP-38 hardening).
- Email notifications, webhooks, analytics events, public GET API.

## Architecture and file plan

```text
src/
├── server/
│   ├── db/schema/responses.ts               # NEW: responses table + status enum
│   └── modules/
│       ├── forms/public-forms.service.ts    # loader gains internal form/version ids
│       └── responses/
│           ├── submit-response.service.ts   # NEW: submit use-case
│           ├── rate-limiter.ts              # NEW: pure fixed-window limiter
│           ├── rate-limiter.test.ts         # NEW
│           └── submit-response.integration.test.ts  # gated DB tests
├── app/api/public/forms/[slug]/responses/
│   └── route.ts                             # NEW: thin POST handler
└── features/form-renderer/
    └── public-form.tsx                      # submit wiring, startedAt, error banner,
                                             # thank-you without not-collecting note
```

Route Handler responsibilities only: read/limit body → parse JSON → call service with client IP → map typed errors to HTTP. All rules (snapshot resolution, validation, normalization, limiting) live in the service module.

## Submission contract

Request: `POST /api/public/forms/{slug}/responses`
```json
{ "answers": { "<questionId>": "<value>" }, "startedAt": "2026-…Z" }
```

- `200 { "ok": true }` — stored.
- `404 { "ok": false }` — unknown slug, or form not currently `PUBLISHED` (identical body for all).
- `409`? No — validation is `422 { "ok": false, "issues": [{ "questionId", "code", "message" }] }` using the shared `AnswerIssue` shape.
- `400 { "ok": false }` — malformed JSON, non-object body, missing/non-object `answers`, body over 256 KiB.
- `429 { "ok": false }` + `Retry-After: <seconds>` — rate limited.

Service normalization: iterate definition questions in order; include the answer only when `!isAnswerEmpty(value)`; values stored as submitted (already type-checked by `validateAnswers`). `duration_seconds`: `startedAt` parses to a finite past timestamp → `clamp(round((receivedAt - startedAt)/1000), 0, 86400)`, else null.

## UX and security

- Classic Submit disables while submitting (`Submitting…` label); conversational final Continue likewise. On network/server failure (non-422), an alert banner (`role="alert"`) says submission failed and answers are preserved for retry — for classic it sits above the sticky bar; conversational shows it on the final step. Thank-you view replaces the form only after a confirmed `200`.
- `422` issues map to RHF field errors (`setError` per question id with the server message) and focus the first invalid control — identical presentation to client-side validation failures.
- Security: snapshot-only resolution (never drafts), server-side re-validation of every field, unknown-key rejection, body size cap, JSON content-type enforcement, per-IP/slug rate limiting, no answer/IP/user-agent logging or storage, generic 404 body with no existence oracle. Rate limiting is per-process (decision 5) — documented, not disguised as distributed protection.
- Accessibility: submitting state is programmatically determinable (disabled + label change), errors keep the MVP-13/14/15 patterns, thank-you heading receives focus on swap (existing behavior preserved).

## Dependencies

**None new.** Next.js Route Handlers, Drizzle, Zod, and React Hook Form are already in the stack. No Redis/queue/captcha packages in this milestone (see decision 5/10 limitations).

## Testing plan

### Unit tests (Vitest)

- Rate limiter: allows up to limit, rejects over limit with correct `retryAfterSeconds`, window reset after clock advance, independent keys (slug+IP), expired entries pruned.
- Existing answer-validation, schema, builder, and renderer logic suites unchanged.

### DB integration (gated, real PostgreSQL)

- Valid submission persists one `COMPLETED` row with normalized answers (optional empties omitted), correct `form_id`/`form_version_id`/`workspace_id`, and clamped duration.
- Invalid answers (missing required, bad email, unknown question id, wrong types) → `VALIDATION_FAILED` with shared codes; zero rows written.
- Draft slug, closed form slug, unknown slug → `NOT_FOUND`; no rows.
- Republished form: submissions after v2 land on v2; v1 submissions remain attached to v1.
- Rate limiter: exceeding the injected limit → `RATE_LIMITED` before persistence.

### Playwright E2E (`e2e/public-forms.spec.ts` additions)

- Happy path (classic seed): fill valid answers → Submit → thank-you heading **without** the not-collecting note; assert via Pool that exactly one response row exists with expected answers and `COMPLETED` status.
- Conversational seed: complete steps → final Continue submits → thank-you; row persisted.
- Invalid submit creates no row (Pool count before/after) and shows inline errors.
- Draft form slug: `POST` via request fixture returns 404 and creates no row.
- Regression: MVP-13/14/15 public journeys (updated where the not-collecting note was asserted), preview, builder, and auth suites pass.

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

- A valid submission from a published form persists exactly one normalized `COMPLETED` response against the live snapshot version.
- Invalid, unknown-key, malformed, oversized, or unpublished-form submissions are rejected with the specified status/body and write nothing.
- Repetitive submissions from one IP per slug are rate-limited with `429` + `Retry-After` (per-process limitation documented).
- Both classic and conversational clients submit through the same path, preserve answers on failure, surface server issues as field errors, and lose the not-collecting note.
- No dashboard, export, analytics, notification, settings, or shared-limiter scope is introduced.
- All required checks pass or are explicitly reported as BLOCKED.

## Risks and mitigations

- **Client/server validation drift:** both sides run the generated schema/`validateAnswers` from one module; integration tests assert server codes match client codes for the same payloads.
- **Snapshot race (republish mid-submit):** submission resolves the snapshot at POST time inside the service; a republish between page load and submit means the response lands on the newer version — acceptable and documented (respondent saw vN, submitted against live vN+1 validation; definition question ids are stable across versions only if unchanged — validation against the live snapshot is the authority MVP-17 defines).
- **Rate-limiter memory growth:** keys expire with their windows and are pruned opportunistically; per-process scope is documented for MVP-38.
- **Abuse via scripted posts:** size caps + limiting + server validation bound the surface in this milestone; CAPTCHA/shared limiting is MVP-38.
- **Duration spoofing:** client `startedAt` only affects the informational duration, clamped server-side; it never gates acceptance.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-13/16 records, and the shipped submit paths in `PublicForm`.
2. Add the `responses` schema + migration; apply locally.
3. Extend the public loader with internal ids (surface unchanged).
4. Implement the rate limiter (+ unit tests) and `submitResponse` service with gated integration tests.
5. Add the thin Route Handler with size/content guards and error mapping.
6. Wire client submission in `PublicForm` (both shells): startedAt, submitting/error states, 422→field errors, thank-you without the note.
7. Add E2E coverage (persisted happy path both layouts, invalid writes nothing, draft POST 404).
8. Update README and this delivery record; run full verification including BrowserStack when available.

## Definition of done

- Respondents' valid answers are persisted exactly once per accepted submission, attached to the published snapshot they were validated against.
- Server-side validation, normalization, and abuse limits are enforced in one service module with structured, oracle-free errors.
- Both public layouts submit through the same client path and lose the not-collecting placeholder.
- No dashboard/export/analytics/settings scope is introduced; documentation records final behavior and limitations.

## Delivery record

To be completed after implementation: final request/response contract, normalization and duration rules, rate-limit parameters and per-process limitation, files changed, migration details, dependency status (none expected), test/build/browser results, security findings, commits, push status, and known limitations.

## Next MVP

MVP-18 builds the responses dashboard (list/detail/filter) over these rows; MVP-19 adds CSV export. MVP-24 later adds partial responses on top of the same endpoint contract.

---

**End of MVP-17.**

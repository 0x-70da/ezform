# MVP-16: Form Publishing & Public URLs

## Status

Implemented on `feat/mvp-16-publishing` (stacked on the MVP-15 branch). Verification: format, typecheck, lint, unit tests, DB-gated suite, database check, local Playwright, and production build — results in the delivery record below. No new packages and no migrations (the MVP-13 snapshot schema carries the milestone). BrowserStack was driven through the project's SDK with credentials supplied via a private prompt (never written to the repo).

## Product outcome

An OWNER or ADMIN can publish a ready form from the form details page or the builder's readiness panel, copy its public URL, and watch edits stay private until explicitly republished. Closing a form takes it offline without losing its snapshot; reopening brings the same snapshot back. Every publish creates a new immutable version that respondents keep seeing until the next publish.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §6.3–6.4 (metadata, publishing rules), §12.3–12.4 (sharing, publishing validation), §23–26 (schema/API/shape), and §33 roadmap.
2. `AGENTS.md`, especially Form Engine, Backend, Database, Security, and Testing standards. Business logic lives in server modules; Server Actions stay thin.
3. `mvp/MVP-12.md` (publish-readiness rules and builder panel), `mvp/MVP-13.md` (snapshot schema, public loader, `/f/[slug]`), `mvp/MVP-14.md`/`MVP-15.md` delivery records (public layouts must keep working against snapshots).
4. Current code: `src/server/modules/forms/forms.service.ts` (transitions, save/update guards), `forms-policy.ts`, `public-forms.service.ts`, `src/app/(dashboard)/forms/[formId]/page.tsx` (lifecycle card), builder header/readiness panel, and `src/server/db/schema/forms.ts`.
5. Verify installed Next.js server-action and Drizzle transaction APIs are already in use — no new library surface is expected. Consult Context7 only if a new API is genuinely needed.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-13 shipped `form_versions` (unique `(form_id, version_number)`, cascade delete) and `forms.published_version_id` (plain UUID, no FK), plus `getPublishedFormBySlug`, which serves only `PUBLISHED` forms whose snapshot validates. No production code creates version rows today; E2E seeds them via SQL.
- Lifecycle today: create → `DRAFT`; archive `DRAFT → ARCHIVED`; restore `ARCHIVED → DRAFT`; delete blocked for `PUBLISHED/CLOSED`. `saveFormDefinition` and `updateForm` reject `PUBLISHED/CLOSED` edits ("cannot be edited in this milestone"). Builder and preview pages 404 unless `DRAFT/ARCHIVED`.
- `validateForPublishing` (MVP-12) exists as the single readiness contract and powers the builder readiness panel.
- Roles today: OWNER/ADMIN can archive/restore/delete; EDITOR can create/update/duplicate; VIEWER read-only. There are no publish/close/reopen capabilities.

## Product decisions

1. **Publishing creates an immutable snapshot; drafts stay editable.** `publishForm` copies the current validated draft into a new `form_versions` row (`version_number = max + 1` within the workspace-locked transaction), points `published_version_id` at it, sets `status = PUBLISHED` and `published_at = now()`. Respondents only ever see snapshots via the MVP-13 loader — never the working draft.
2. **Draft editing is allowed in every status.** Remove the `PUBLISHED/CLOSED` editing bans from `saveFormDefinition` and `updateForm`, and lift the builder/preview status 404s. Editing a published form's draft changes nothing public until the next publish (decision 1) — this is the PLAN §6.4 model ("new edits should not affect respondents until a new version is published"). The details page makes the state explicit with an *Unpublished changes* indicator when the draft differs from the live snapshot.
3. **Transitions are explicit and total:**
   - `publish`: `DRAFT | PUBLISHED | CLOSED → PUBLISHED` (new snapshot version every time; republishing an unchanged draft still creates a new version — cheap and unambiguous).
   - `close`: `PUBLISHED → CLOSED` (snapshot retained; public route 404s because the loader requires `PUBLISHED`).
   - `reopen`: `CLOSED → PUBLISHED` (same snapshot resumes serving; no new version).
   - `archive`: `DRAFT | PUBLISHED | CLOSED → ARCHIVED` (snapshot retained; public route 404s).
   - `restore`: `ARCHIVED → DRAFT` (unchanged; a restored previously-published form stays offline until republished, even though its old snapshot row still exists).
   - `delete`: `DRAFT | ARCHIVED` only (unchanged restriction; archive a published form first, then delete — cascade removes its versions).
   Anything else is `INVALID_TRANSITION`. `ARCHIVED` forms cannot publish directly (restore to draft first).
4. **Publish is gated by the shared readiness validator.** `publishForm` runs `validateForPublishing(draft, { title })` inside the transaction after re-validating the stored draft shape; any issues abort with a new `NOT_READY` `FormError` code and create **no** version. No second rule list anywhere.
5. **New capabilities: `publish`, `close`, `reopen` — OWNER/ADMIN only.** Added to `FormCapability` and the policy matrix alongside the existing lifecycle capabilities. EDITORs can prepare drafts but cannot publish/close/reopen; VIEWERs remain read-only. Every service function re-authorizes server-side as today; hidden buttons are not authorization.
6. **Slug is live metadata, snapshot is frozen content.** The globally unique slug already exists and is editable via form details (existing validation). Publishing does not freeze the slug: renaming it moves the public URL immediately (snapshot definition unchanged, since the loader reads title/slug from `forms` and the definition from the snapshot). Deleting a form frees its slug for reuse (existing global-uniqueness semantics; noted as a known consequence, not changed here).
7. **Public URL surface is copy/open, not a new route.** The details Publishing card shows the canonical `/f/{slug}` URL (absolute via request origin), a copy button (clipboard API with a transient "Copied" state), and an "Open public form" link (new tab) shown only while `PUBLISHED`. Closed/archived/draft states show the URL dimmed with its state explained, or omit the open action — the URL string itself is not secret.
8. **Publish entry points: details card + builder readiness panel.** Form details gets a dedicated Publishing card (status, live URL, snapshot version + published-at when present, unpublished-changes indicator, Publish/Publish new version/Close/Reopen actions gated by capability+state). The builder readiness panel's ready state gains a Publish button for OWNER/ADMIN, enabled only when the draft is clean-saved (not dirty, no invalid config/theme drafts — publishing must never snapshot unsaved or invalid local state) and ready; it publishes via the same action and redirects to form details with the existing notice pattern. Preview gating already requires a clean save and is unchanged.
9. **No new schema, migration, or packages.** `form_versions`, `published_version_id`, and `published_at` exist from MVP-13. Version-number allocation happens inside the existing workspace-locked transaction pattern. No public API changes: the page route and loader from MVP-13 are reused untouched.
10. **Submission stays not-collecting.** Public layouts keep the MVP-17 placeholder thank-you note. Publishing changes only who can reach the page and which definition snapshot it renders.

## Scope

### Included

- Service: `publishForm`, `closeForm`, `reopenForm`; extended `transitionForm` archive-from-published support; `NOT_READY` error code; publish-capability authorization; draft/metadata editing allowed in all statuses; authorized snapshot read for the details page (live version number + draft-vs-snapshot comparison).
- Policy: `publish`/`close`/`reopen` capabilities (OWNER/ADMIN).
- Actions: thin Server Actions for publish/close/reopen following the existing lifecycle patterns and notice/error redirects.
- UI: Publishing card on form details (status, URL + copy + open, version/published-at, unpublished-changes indicator, gated actions, readiness issue count when not ready); builder readiness-panel Publish button with clean-save gating; builder/preview status guards lifted.
- Tests: service integration (versions, immutability, gates, transitions, roles, isolation, cascade), E2E lifecycle journey (publish → public isolation of later edits → republish → close 404 → reopen), viewer/editor publish denial in UI + service.
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Response submission, storage, limits, and removal of the not-collecting note (MVP-17).
- Advanced response settings: accept-responses toggle beyond status, max responses, start/end dates, password protection (MVP-25). `CLOSED` is the existing off-switch.
- Slug history/redirects, custom domains, QR codes, embeds, social metadata (MVP-32). No slug-freeze semantics (decision 6).
- Version history UI (browsing/rolling back old snapshots), version pruning, diff views.
- Analytics views/starts (MVP-26), notifications on publish (MVP-28), webhooks (MVP-33).
- Changes to public rendering layouts (MVP-14/15), preview behavior beyond the status-guard lift, or builder save/recovery behavior.

## Architecture and file plan

```text
src/
├── server/modules/forms/
│   ├── forms.service.ts            # publish/close/reopen, archive-from-published,
│   │                               #   edit guards lifted, NOT_READY, snapshot read
│   ├── forms.service.integration.test.ts  # publish lifecycle coverage
│   ├── forms-policy.ts             # + publish/close/reopen capabilities
│   └── forms.schemas.ts            # unchanged (no new inputs)
├── app/(dashboard)/forms/
│   ├── actions.ts                  # publish/close/reopen Server Actions
│   └── [formId]/
│       ├── page.tsx                # Publishing card + status-aware actions
│       ├── builder/page.tsx        # status guard lifted
│       └── preview/page.tsx        # status guard lifted
├── features/form-builder/components/
│   ├── publish-readiness.tsx       # ready-state Publish button (gated)
│   └── form-builder.tsx            # passes canPublish + clean-state to panel
└── features/forms/components/
    └── copy-public-url.tsx         # NEW: clipboard copy button (client)
```

All authorization/status/validation logic stays in the service; pages and actions only compose and redirect.

## Data and transition details

- `publishForm` transaction: lock workspace → authorize `publish` → load form → require status in {DRAFT, PUBLISHED, CLOSED} → parse stored draft (`migrateFormDefinition`, failures map to `INVALID_DEFINITION`) → `validateForPublishing` (issues → `NOT_READY`, include count in message) → `version_number = max(existing)+1` → insert snapshot → update form (`status=PUBLISHED`, `published_version_id`, `published_at=now()`, `updatedAt`) → return updated form.
- `closeForm`/`reopenForm` reuse the locked-transition pattern with capability `close`/`reopen` and strict expected-status checks.
- Snapshot immutability is by convention enforced in code review: no update/delete paths for `form_versions` exist except cascade on form delete; add no repository functions that mutate snapshots.
- Unpublished-changes detection (details page): serialize-compare the validated draft definition against the live snapshot definition (both migrated to current version first). Equality is structural JSON equality of the canonical parsed forms.
- Loader semantics are unchanged (MVP-13): only `status='PUBLISHED'` + resolvable snapshot serves; closing/archiving/restoring therefore takes the public page offline with the identical generic 404.

## UX and security

- Publishing card states, in plain language: `Draft — not published`, `Published · v{n} · {date}`, `Published · v{n} · Unpublished changes`, `Closed`, `Archived`. The primary action label adapts: *Publish form* (draft/closed via publish), *Publish new version* (published), *Reopen form* (closed + no draft changes… reopen is always available from closed regardless; publish-from-closed is the separate button when draft changed).
  Simplify: from `CLOSED`, show both *Reopen form* (resume snapshot) and *Publish form* (new snapshot) when the draft differs or is ready; when draft == snapshot only *Reopen form* is primary. Keep the matrix small and test-covered.
- Not-ready publish attempts never partly succeed: button disabled when readiness fails (details card lists the issue count; builder panel already lists them), server still enforces `NOT_READY`.
- Copy button uses `navigator.clipboard.writeText` with a textarea fallback and transient `Copied` feedback; failure is silent-safe (URL text remains selectable).
- Security: publish/close/reopen re-authorize membership + capability inside the transaction; cross-workspace ids remain indistinguishable from missing; public URL exposes only title/description/slug + snapshot definition (MVP-13 loader contract); no draft, workspace, or user data is added to any public surface.
- Slug edits on a published form take effect immediately (decision 6) — the details form already warns via its existing slug field help text; no new warning flow in this milestone.

## Testing plan

### Service integration (gated, real PostgreSQL)

- First publish: v1 row created with the draft definition, form `PUBLISHED`, `published_version_id`/`published_at` set; loader serves it.
- Snapshot immutability: edit draft after publish → loader still serves v1; republish → v2 with new content, v1 row byte-identical.
- Gate: draft with zero questions / blank question title → `NOT_READY`, no version row, status unchanged.
- Transitions: close (loader null, snapshot retained) → reopen (same version serves); publish from closed creates next version; archive published → loader null → restore → `DRAFT`, loader still null; publish from archived rejected; delete published rejected, archive→delete cascades versions away.
- Roles: EDITOR publish/close/reopen → `FORBIDDEN`; VIEWER likewise; cross-workspace publish → `NOT_FOUND`.
- Concurrency sanity: two sequential publishes produce version numbers 1 then 2 (unique constraint holds).

### Playwright E2E (`e2e/forms.spec.ts` additions)

- Publish journey: create form → builder adds titled question → Save → details Publishing card shows *Publish form* → click → notice, public URL + version shown → open `/f/{slug}` (same browser, goto) sees the question.
- Isolation: edit the question title in builder → Save → public page still shows the old title and details shows *Unpublished changes* → *Publish new version* → public page shows the new title.
- Close → public URL shows generic not-available → Reopen → public page back.
- Viewer (extend the invited-viewer flow): no Publish button on details/builder; direct action attempt is unnecessary (service tests cover enforcement).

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

- Publishing a ready form creates an immutable snapshot version, flips status to `PUBLISHED`, and makes `/f/{slug}` serve exactly that snapshot.
- Draft edits (builder or metadata) while published never leak into the public page until republished; the details page flags unpublished changes.
- Not-ready drafts cannot publish (`NOT_READY`, no partial writes); only OWNER/ADMIN can publish/close/reopen (service-enforced).
- Close/reopen/archive/restore transitions behave per decision 3, with the public page 404ing identically in every offline state.
- Builder and preview work for published/closed forms (editing the draft), with publish available from the readiness panel when clean and ready.
- No submission, settings, version-history, or share-embed scope is introduced; no migration is required.
- All required checks pass or are explicitly reported as BLOCKED.

## Risks and mitigations

- **Accidental draft leakage:** every public read goes through the snapshot loader (MVP-13) — publishing writes snapshots only; add an integration assertion that post-publish draft edits don't change loader output.
- **Version-number races:** allocation happens under the existing per-workspace row lock inside one transaction; unique constraint is the backstop.
- **Slug move confusion:** renaming a published form's slug changes its URL immediately (decision 6); the Publishing card always displays the current URL so the state is visible where the slug is edited.
- **Status-guard lift regressions:** removing builder/preview status 404s touches metadata-editable checks on the details page — existing lifecycle E2E (archive/restore/delete) plus new publish journeys gate this.
- **Restore-after-archive surprise:** restoring a previously published form lands in `DRAFT` (offline) even though a snapshot exists — the Publishing card states this plainly (*Publish to go live again*).

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-12/13/14/15 records, and the current forms service/policy/pages; verify no migration is needed.
2. Extend policy capabilities; implement publish/close/reopen + archive-from-published in the service with `NOT_READY`; lift edit guards.
3. Add gated integration coverage for versions, immutability, gates, transitions, and roles.
4. Wire Server Actions and the details Publishing card (status, URL copy/open, version info, unpublished-changes, gated actions).
5. Lift builder/preview status guards; add readiness-panel Publish button with clean-save gating.
6. Add the E2E publish lifecycle journey (publish → isolation → republish → close → reopen) and viewer denial assertion.
7. Update README and this delivery record; run full verification including BrowserStack when available.

## Definition of done

- OWNER/ADMIN users can publish, republish, close, and reopen forms from the dashboard, with immutable snapshots behind the existing public URL.
- Respondents only ever see the latest published snapshot; drafts and offline states are indistinguishable from outside.
- Readiness gating, role enforcement, and transition rules are enforced once in the service and covered by integration + E2E tests.
- No submission/settings/version-history scope is introduced; documentation records final behavior and limitations.

### Transition matrix (as implemented)

- `publish`: `DRAFT | PUBLISHED | CLOSED → PUBLISHED`, always writes a new snapshot version (`max+1` under the workspace lock); `ARCHIVED` rejected.
- `close`: `PUBLISHED → CLOSED`; `reopen`: `CLOSED → PUBLISHED` (same snapshot).
- `archive`: `DRAFT | PUBLISHED | CLOSED → ARCHIVED`; `restore`: `ARCHIVED → DRAFT` (offline until republished).
- `delete`: `DRAFT | ARCHIVED` only (unchanged); cascade removes versions.
- Draft/metadata editing is allowed in every status; only snapshots are public.
- New `publish`/`close`/`reopen` capabilities are OWNER/ADMIN-only; `publishForm` re-validates the stored draft and runs `validateForPublishing`, aborting with `NOT_READY` (no version written) on issues.

### UI behavior

Form details gained a Publishing card: state line (including live version number, published date, and an *Unpublished changes* badge when the parsed draft differs from the live snapshot), copyable `/f/{slug}` URL with copy button and (while published) an Open-public-form link, readiness issue count when blocked, and capability/state-gated Publish / Publish new version / Close / Reopen actions with published/closed/reopened notices. The builder readiness panel's ready state carries the same Publish action, enabled only when the draft is clean-saved and valid. Builder and preview status guards were lifted (published/closed drafts remain editable/previewable).

### Files changed

- `src/server/modules/forms/forms.service.ts`: `publishForm`, generalized lifecycle transitions (close/reopen/archive-from-published), `getFormPublishState`, `NOT_READY` code, edit guards lifted.
- `src/server/modules/forms/forms-policy.ts`: `publish`/`close`/`reopen` capabilities.
- `src/server/modules/forms/forms.service.integration.test.ts`: publish lifecycle suite (versions, immutability, gates, transitions, roles, cascade) and the updated published-editing expectation.
- `src/app/(dashboard)/forms/actions.ts`: publish/close/reopen Server Actions.
- `src/app/(dashboard)/forms/[formId]/page.tsx`: Publishing card, notices, archive-from-published.
- `src/app/(dashboard)/forms/[formId]/builder/page.tsx`, `preview/page.tsx`: status guards lifted; builder receives `canPublish`.
- `src/features/form-builder/components/form-builder.tsx`, `publish-readiness.tsx`: gated Publish button in the ready state.
- `src/features/forms/components/copy-public-url.tsx` (new): clipboard copy for the public URL.
- `e2e/forms.spec.ts`: publish → isolation → republish → close → reopen journey.
- `e2e/workspaces.spec.ts`: invited VIEWER sees no Publish action (with the owners/admins explanation).
- `README.md`, this document.

### Dependencies, database, and security

No new packages, no migrations. Publishing re-authorizes membership + capability inside the workspace-locked transaction; version allocation is serialized by the same lock with the unique `(form_id, version_number)` constraint as backstop. The public loader (MVP-13) is unchanged and remains the only public data boundary; offline states return the identical generic 404.

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS |
| DB-gated suite | PASS (incl. new publish lifecycle tests) |
| Database sanity | PASS |
| Local Playwright | PASS (incl. publish lifecycle + viewer denial) |
| BrowserStack Automate | Full run 27/29 — remote socket-idle timeouts in the dashboard workspace-switch case and a pre-hydration palette click in the publish journey; focused reruns PASS for both (publish test now retries the palette click until the editor mounts): https://automate.browserstack.com/dashboard/v2/builds/943613d398e8000e91ad4d349e2fe8e6a847590c · Full run: https://automate.browserstack.com/dashboard/v2/builds/d20593e8222cfd050eb3fb139cc2ba74785ab1b4 |
| Production build | PASS |

### Known limitations

- Slug is live metadata: renaming a published form's slug moves its URL immediately (snapshot content unchanged); freed slugs can be claimed by new forms after deletion.
- No version-history browsing or rollback UI — snapshots are write-once by convention; rollback is "edit draft + republish".
- Restoring an archived published form lands in `DRAFT` (offline) even though an old snapshot exists; republish to go live.
- Response collection remains unimplemented (MVP-17); published forms render the not-collecting thank-you state.

## Next MVP

MVP-17 replaces the not-collecting thank-you state with real response submission: POST endpoint reusing `validateAnswers` server-side, response persistence against the published snapshot version, and submission security (status checks, rate limiting).

---

**End of MVP-16.**

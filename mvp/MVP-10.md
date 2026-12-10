# MVP-10: Builder State, Undo/Redo & Autosave

## Status

Implemented on `feat/mvp-10-builder-state-autosave`. This MVP adds reliable editing state and automatic draft persistence to the existing Form Builder. It builds on the revision-aware save path in MVP-08 and the validated question configuration model in MVP-09.

## Product outcome

An authorized editor can make a sequence of changes, undo or redo recent edits, and have valid changes saved automatically. The builder clearly reports editing, saving, saved, retry, and conflict states. A local recovery copy protects unsaved work across reloads or temporary network failures, while server revision checks prevent overwriting a newer version.

## Product decisions

1. **Keep the form definition canonical.** Continue to use the current `FormDefinition` as the sole document state. Selection, save status, history, and recovery metadata are editor state; do not maintain a second mutable definition model.
2. **Use a focused builder store.** PLAN.md §7.4 calls for Zustand for complex builder state. Add Zustand for this lifecycle if current reducer composition proves insufficient; keep store creation scoped to a single mounted builder/form and avoid global cross-form state. Store actions stay typed and delegate document changes to existing pure mutation functions.
3. **History records user edits, not navigation.** Undo/redo covers meaningful definition changes (question add/remove/duplicate/reorder, common fields, and type-specific configuration/options). Selection changes, focus, save status, and transient invalid text drafts do not create history entries. Group rapid changes to the same field into a single undo step after a short idle boundary; drag reorder and compound actions are one step each. Bound history (initial target: 100 entries) and clear redo on a new edit.
4. **Invalid input remains editable.** Preserve MVP-09's local raw drafts for temporarily invalid config values. Do not autosave an invalid definition or put transient invalid text into the canonical validated document/history. When corrected, commit the valid config as one normal history edit. Keep the existing safe validation feedback.
5. **Debounced, serialized autosave.** Autosave valid dirty definitions after a short quiet period (initial target: 800 ms). Only one write per form may be in flight. If more edits arrive during a write, finish that write and then persist the newest snapshot using the returned revision; never allow out-of-order writes or silently drop a newer edit. No periodic polling or background service is needed.
6. **Retry transient failures safely.** Retain dirty state and local recovery data on network/server failure. Expose a clear Retry action and apply bounded automatic retries with backoff only for transient failures; validation, authorization, not-found, and conflict outcomes are not retried automatically. Do not send duplicate concurrent writes.
7. **Conflict is explicit and non-destructive.** On `CONFLICT`, stop autosave for that editor session and retain local edits. Tell the user the server has a newer version. Offer reload latest and preserve/reapply local work options only when the UI can present a safe, explicit choice; do not silently merge or overwrite. A retry of the old revision is prohibited. Reload must fetch through the existing authorized page/service boundary.
8. **Browser recovery is scoped and disposable.** Persist only the latest valid dirty definition and its base server revision in browser storage, keyed by authenticated user and form ID and tagged with a format version and timestamp. Apply a documented expiry and size cap. Never store session tokens, answer submissions, or unrelated workspace data. On load, compare recovered base revision with the server revision and ask the editor to recover or discard; do not auto-apply a stale local copy. Clear the entry after a confirmed save, explicit discard, or successful recovery followed by save. Storage denial/quota errors must degrade gracefully to in-memory editing and a visible unsaved state.
9. **Warn before losing work.** Register `beforeunload` only while valid unsaved changes or a pending save exist. Keep the warning native and minimal. Use framework navigation interception only if supported by the installed Next.js APIs without fragile router patches; the persistent recovery copy remains the primary protection.
10. **Read-only remains read-only.** VIEWER and other non-editable sessions must not create history mutations, autosave timers, or recovery records. Server authorization remains authoritative.

## Scope

### Included

- Typed editor state for definition, selected question, history cursor, dirty/saving/save status, current revision, recovery status, and transient validation state.
- Bounded undo/redo for all supported MVP-08/09 definition mutations.
- Debounced autosave integrated with `saveBuilderDefinitionAction` and its existing server authorization, schema validation, and revision compare-and-increment contract.
- Save status feedback, safe transient error UI, bounded retry/backoff, and manual retry.
- Durable browser recovery for the latest valid dirty definition, with versioning, expiry, user/form scoping, revision comparison, restore/discard choices, and storage failure handling.
- Dirty-leave warning for browser/page unload while valid unsaved work or a save is pending.
- Concurrency protection for repeated edits during an in-flight save and cleanup of timers/listeners on unmount or form change.
- Unit tests for store transitions, history grouping/limits, persistence queue ordering, retry classification, and recovery parsing/expiry.
- E2E coverage for autosave, undo/redo, save failure/retry, reload recovery, stale-revision conflict, VIEWER behavior, and changes made during a save.
- Update README and this delivery record with actual behavior, limitations, and verification.

### Explicitly out of scope

- Themes and appearance customization (MVP-11).
- Preview or respondent rendering (MVP-12+).
- Publishing, immutable published snapshots, responses, and answer data.
- Cross-tab collaboration, operational transformation, CRDTs, automatic three-way merge, and collaborative presence.
- Server-side autosave queues, background jobs, offline service workers, or guaranteed persistence after browser storage is cleared.
- New database tables/columns, schema versions, API endpoints, or changes to tenant authorization.
- Persisting undo history across sessions; recovery stores only the latest valid document snapshot.
- Replacing the existing server action/service or revision protocol.

## Current architecture and constraints

- This is the existing single Next.js App Router modular monolith.
- The builder is a client UI under `src/features/form-builder/`; `builder-state.ts` currently contains a pure reducer over `FormDefinition`, and `form-builder.tsx` owns manual save state.
- `src/lib/form-definition/` remains framework-agnostic and owns the canonical Zod schemas, discriminated registry, factories, serialization-safe mutations, and validation rules. It must not import Zustand, React, storage, or server-only code.
- `saveBuilderDefinitionAction` in the dashboard forms actions and `saveFormDefinition` service remain the only persistence boundary. Preserve expected-revision compare-and-increment, full server-side validation, authorization, safe error mapping, and existing status policy.
- Keep the current v1 definition envelope, question IDs, option IDs, form status behavior, and server schema unchanged.
- The browser is not authoritative. Recovered JSON is untrusted input: parse it through the current `formDefinitionSchema`, enforce byte/age limits, and bind it to the current authenticated user/form before offering it.
- Keep storage key values opaque and avoid logging serialized definitions, field text, or storage payloads.
- Do not use global module singleton state that can leak one form or user’s edits into another mounted builder.

## State and save model

The implementation should define a clear state machine, for example:

- `clean`: current definition matches last confirmed server snapshot.
- `dirty`: valid local definition differs from the last confirmed snapshot.
- `scheduled`: debounce timer is waiting.
- `saving`: one request is in flight.
- `saved`: latest local snapshot is confirmed at a known revision.
- `retryable-error`: last transient request failed; local edits are retained.
- `conflict`: server revision advanced; writes are paused pending user choice.
- `invalid-draft`: raw config draft cannot currently form a valid definition; autosave pauses while the visible raw input is retained.

Keep dirty determination based on a stable normalized serialization or an equivalent value comparison against the last successfully saved snapshot, not a separately mutated boolean. Associate each save request with its submitted snapshot/revision. When it completes, update the confirmed snapshot/revision to that request; if the current document has advanced, remain dirty and schedule the next save.

The recovery record should be a small, versioned object containing at minimum: format version, user ID, form ID, base revision, saved-at timestamp, and validated definition. Validate both the record and nested definition before use. Enforce a conservative serialized size limit (initial target 1 MiB) and expiry (initial target 7 days); document these constants and test boundary cases.

## UX and accessibility

- Show concise, announced states such as “Unsaved changes”, “Saving…”, “All changes saved”, “Save failed — retry”, and a distinct conflict notice. Avoid noisy announcements on every keystroke.
- Offer Undo and Redo controls with clear labels, keyboard shortcuts (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, and `Ctrl/Cmd+Y` where appropriate), disabled states, and no interception while focus is in text inputs where native editing shortcuts should apply.
- Do not intercept browser shortcuts in editable text controls or when a dialog/menu owns keyboard input.
- Use buttons with accessible names and tooltips or visible text; do not rely on icons or color alone.
- Recovery prompts must identify the form and offer explicit “Restore local draft” and “Discard local draft” actions, with a safe explanation if the recovered base revision is stale.
- Retry and conflict actions must be keyboard reachable and announced without duplicate live regions.
- Retain current responsive layout, focus visibility, reduced-motion behavior, and viewer read-only affordances.

## Dependencies

Expected: Zustand is a likely addition because PLAN.md §7.4 explicitly assigns complex builder state to it; confirm installed current stable version and official docs/Context7 before adding it. Do not add a persistence middleware if a small, explicit versioned recovery adapter is safer and more transparent. Use browser storage APIs directly behind a testable adapter; no new retry, history, or IndexedDB library is expected. Reuse existing React, Zod, Playwright, and server-action tooling.

Do not add a database migration or server dependency. If Zustand is not needed after examining the final store design, document the reason and keep state local rather than adding a redundant abstraction.

## Testing plan

### Unit tests (Vitest)

- Store/reducer updates preserve selection and canonical definition invariants.
- Undo/redo works for add, duplicate, delete, reorder, common fields, type config, and options; redo clears after a new edit.
- Rapid text edits group predictably; selection/save-state changes do not enter history; history limit is enforced.
- Invalid raw drafts are retained without contaminating document history or autosave payloads, and a valid correction creates the intended edit.
- Save scheduler debounces, serializes writes, uses returned revisions, and sends the newest queued snapshot after an in-flight save.
- Retry classification, backoff ceiling, cancellation, and no-retry behavior for conflict/validation/authorization errors.
- Recovery record version, owner/form binding, schema validation, expiry, size cap, stale base revision, malformed JSON, storage exceptions, and cleanup.
- Dirty state and beforeunload activation/deactivation follow saves, edits, conflict, invalid drafts, and unmount.

### Integration / component tests

- Status changes are announced accessibly and do not flicker through stale completion callbacks.
- Undo/redo controls and keyboard shortcuts work, including focus exclusions.
- Restore/discard flows preserve valid local work and never auto-apply an incompatible or stale snapshot.
- Viewer cannot edit, autosave, write recovery records, or trigger save actions.

### Playwright E2E

- Make several edits, undo/redo, wait for autosave, reload, and confirm persisted values and revision.
- Type rapidly and verify no intermediate or out-of-order save overwrites the final definition.
- Cause a transient failure, confirm visible retry status, restore service, retry, and verify persisted changes.
- Reload with a recoverable unsaved local snapshot; explicitly restore it and verify autosave; separately discard it.
- Simulate an external revision change and verify autosave pauses, local edits remain, and the conflict UI offers safe actions without overwriting server state.
- Verify invalid config draft does not autosave and remains correctable.
- Verify VIEWER receives no editing, recovery, or save capability.
- Verify the unload warning is enabled only while work is at risk; use deterministic browser assertions and avoid relying on native prompt wording.
- Keep auth, workspace, forms CRUD/lifecycle, MVP-08 builder, and MVP-09 config tests passing.

## Required project checks

Use the actual scripts available in `package.json` and report results:

| Check | Command |
| --- | --- |
| Format | `pnpm format:check` |
| TypeScript | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration tests | `pnpm test` and gated DB suite when safe |
| Database sanity | `pnpm db:check` |
| Local browser E2E | `pnpm test:e2e` |
| BrowserStack Automate | `pnpm test:browserstack` / requested configured BrowserStack flow |
| Production build | `pnpm build` |

No database change is expected. Do not claim a BrowserStack MCP run when only the SDK was available; report the actual route used. Do not report skipped gated tests as passes.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-08, MVP-09, and this plan; inspect current branch/status, scripts, builder component/store boundaries, server action result codes, and existing tests.
2. Check installed React/Next/Zustand/Zod versions and consult current official docs or Context7 if available. Decide and document the minimal state ownership and recovery-storage design before implementation.
3. Define typed builder state and history semantics around the canonical `FormDefinition`; add tests before connecting autosave.
4. Implement bounded undo/redo and keyboard-accessible controls without capturing selection or save-state changes as edits.
5. Implement a versioned recovery adapter with strict parsing, size/expiry caps, user/form scoping, stale-revision UX, and storage-failure behavior.
6. Implement a debounced serialized save coordinator with revision chaining, cleanup, transient retry, manual retry, and explicit conflict stop state.
7. Integrate accessible save/recovery/conflict UI and guarded unload handling; preserve the MVP-09 invalid-draft editing path.
8. Add unit, component, service-boundary, and Playwright coverage for races, failures, recovery, history, and VIEWER restrictions.
9. Update README and this document with implementation decisions and actual verification evidence.
10. Run required checks, inspect final diff for secret/data leakage and cross-form state risks, then report any genuine limitations.

## Risks and mitigations

- **Out-of-order network completion:** Permit only one in-flight write per form and chain later saves from the confirmed returned revision.
- **Autosave request loops:** Compare submitted and current snapshots; only queue another write when the latest valid document differs from the confirmed snapshot.
- **Lost local edits on conflict:** Stop writes and preserve the recovery snapshot; never silently reload or retry with a stale revision.
- **Unsafe recovery JSON:** Treat all storage as untrusted, validate user/form/version/revision/expiry/size and parse with the canonical schema.
- **History memory growth:** Keep bounded history and avoid storing selection, transient drafts, and save metadata in snapshots.
- **Undo after save semantics:** Undo is a new document edit; it marks the document dirty and autosaves as a new revision. History is session-scoped.
- **Cross-user/form leakage:** Create builder state per form instance, scope storage keys to authenticated user and form, and clear timers/listeners on unmount.
- **Sensitive data in browser storage:** Store only form structure/configuration, with documented expiry and size limits; do not persist response data or credentials.
- **Invalid configuration drafts:** Pause persistence while invalid and keep the draft in memory; do not serialize invalid values into recovery.
- **Browser storage unavailable:** Continue in memory with explicit unsaved status and unload warning; report that recovery could not be stored.

## Definition of done

- The builder provides bounded undo/redo for all supported question-definition changes.
- Valid dirty work autosaves after debounce using the existing server action, with serialized writes and monotonically updated revisions.
- A save response cannot mark newer local edits as saved or overwrite them.
- Transient failures retain local work and expose retry; conflicts pause writes and never silently overwrite newer server data.
- A validated, versioned, bounded, expiring local recovery copy is offered explicitly after reload and is scoped to the current user/form.
- Invalid config drafts remain correctable and are never autosaved.
- Viewer permissions and tenant boundaries remain enforced; viewers cannot mutate local document state or persist recovery.
- No database/schema changes, cross-tab collaboration, automatic merge, publishing, preview, or theme functionality is introduced.
- Relevant tests and configured verification checks are accurately recorded; README and this document contain the final delivery record.

## Delivery record

### Implementation

- Added Zustand 5.1.0 using a per-builder vanilla store factory and `useStore`; history is capped at 100 snapshots and same-field edits group over 600 ms.
- Added a serialized 800 ms autosave coordinator with one in-flight write, revision chaining, bounded 1/2/4 second retry backoff for transport failures, manual retry, and conflict pause.
- Added browser recovery version 1, scoped by user and form, schema-validated, capped at 1 MiB, and expired after 7 days. Recovery is an explicit choice and stale revisions still go through the existing conflict check.
- Kept invalid question configuration drafts outside canonical definition history and autosave. Viewer sessions do not start autosave or recovery.
- No database or server dependency changes. Browser storage contains only the latest valid dirty form definition, never respondent answers or authentication data.
- Context7 and BrowserStack MCP tools were not available in this environment. Current official [Zustand Next.js guidance](https://zustand.docs.pmnd.rs/learn/guides/nextjs.html), [`createStore`](https://zustand.docs.pmnd.rs/reference/apis/create-store), [`useStore`](https://zustand.docs.pmnd.rs/reference/hooks/use-store), and [Next.js App Router guidance](https://nextjs.org/docs/app) were consulted directly. BrowserStack Automate was run through the repository's configured Node SDK script using its [official Playwright integration](https://www.browserstack.com/docs/automate/playwright/getting-started/nodejs/integrate-your-tests).

### Files changed

- Builder store, autosave coordinator, and recovery adapter added under `src/features/form-builder/`, each with Vitest coverage.
- Integrated the builder store and save/recovery UX in `src/features/form-builder/components/form-builder.tsx`; passed authenticated user scope from the builder page.
- Updated question config editing, builder Playwright scenarios, dependency lockfiles, and README.
- No migrations.

### Verification

| Check | Result |
| --- | --- |
| `pnpm format:check` | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| `pnpm test` | PASS: 85 passed; 11 DB-gated skipped |
| `RUN_DB_INTEGRATION_TESTS=1 pnpm test` | PASS: 96 passed |
| `pnpm db:check` | PASS |
| `pnpm test:e2e` | PASS: 19 passed |
| `pnpm build` | PASS |
| `pnpm test:browserstack` | Full suite: 17/19 passed; its builder failure was a post-reload test interaction corrected afterward. The focused builder rerun passed 1/1. The workspace-switch case hit a remote socket-idle timeout. [Full build](https://automation.browserstack.com/builds/ujqfaf3xxbvd8wnhgbbsow7y2mlsse5cfcqxujrm), [focused builder build](https://automation.browserstack.com/builds/i7dyamposeyk1tjuenxohulsjrvzykpjf2quct8z). |

### Security and limitations

- Browser recovery is untrusted local storage and is validated against the canonical schema and current user/form scope before display. Conflicting recovery is never silently written over the server version.
- Browser storage can be unavailable or cleared by the user; in that case editing stays in memory and the UI reports that local recovery is unavailable.
- No database migration or API/server authorization changes were needed.

### Delivery

- Branch: `feat/mvp-10-builder-state-autosave`.
- Commits: `03caa71` (implementation and unit tests), `282c55c` (browser coverage), `23b5e90` (MVP delivery documentation).

## Next MVP

MVP-11 covers form themes and appearance customization. It should integrate appearance settings with the canonical form definition without weakening MVP-10's autosave, revision, or recovery guarantees.

---

**End of MVP-10.**

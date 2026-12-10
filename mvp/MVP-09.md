# MVP-09: Question Types & Question Configuration

## Status

Implemented on `feat/mvp-09-question-configuration`.

## Product outcome

An editor can choose a question in the builder, edit its type-specific settings, manage choice options, save the definition, and reload the page with those settings intact. The UI must use the existing registry and Zod schemas as the source of truth; it must not create parallel question/config models.

## Scope

### Included

- Add a focused config editor for each of the 13 currently registered question types.
- Keep common question title, description, required state, selection, ordering, duplication, deletion, and manual save behavior from MVP-08.
- Edit question configuration immutably in the shared form definition and preserve the selected question ID.
- Add, edit, remove, and reorder options for `MULTIPLE_CHOICE`, `CHECKBOXES`, and `DROPDOWN`; preserve option IDs when editing or reordering and generate a fresh UUID when adding.
- Display accessible labels, help text, constraints, and inline feedback for config fields.
- Parse the full updated definition with the existing schema before saving; display a safe validation error and retain the user's local edits if parsing or the server save fails.
- Update the editor's mobile layout so configuration controls remain usable at narrow widths.
- Add unit/component and Playwright coverage for representative settings from every configuration family and for persistence across reload.
- Update README and this delivery record with final verification when implemented.

### Explicitly out of scope

- Autosave, debounce, retry queues, offline recovery, undo/redo, and history management (MVP-10).
- Changing a question's type or migrating its config to a different question type.
- Preview, respondent rendering, answer validation, publishing, public URLs, immutable published snapshots, or responses.
- Conditional logic, advanced validation rules beyond fields already represented in v1 config, file upload, rich text, arbitrary HTML/CSS, or custom question types.
- New database columns, migrations, API endpoints, save actions, or a second form-definition schema.

## Current architecture and constraints

- The single Next.js App Router application remains a modular monolith.
- `src/lib/form-definition/question-registry.ts` is the canonical discriminated union and config-schema registry. It is isomorphic and must not import React, database code, or server-only modules.
- `src/lib/form-definition/mutations.ts` owns pure immutable definition changes; add a focused config-update helper there (or an equally cohesive pure module) rather than mutating objects in a component.
- `src/features/form-builder/builder-state.ts` owns builder reducer actions. Add a typed config update action without introducing a second copy of the definition.
- `src/features/form-builder/components/form-builder.tsx` owns selected-question editor composition. Prefer a separate focused component/module for type-specific controls to keep the builder shell readable.
- `saveBuilderDefinitionAction` and `saveFormDefinition` remain the server-side trust boundary. Do not trust browser validation and do not accept workspace IDs or roles from the client.
- Preserve the v1 envelope and schema version. Do not loosen strict Zod objects or add undocumented keys.
- Keep `definition_revision` compare-and-increment behavior. A conflict must preserve local edits and offer the existing reload path; do not silently overwrite the server version.
- Keep rendering of user text as text. Never use `dangerouslySetInnerHTML`.

## Configuration fields by type

Use the fields and bounds already defined in `question-registry.ts`; the list below describes their editor affordances, not a request to change the v1 schema.

| Type | Config editor |
| --- | --- |
| `SHORT_TEXT` | Placeholder, minimum length, maximum length |
| `LONG_TEXT` | Placeholder, minimum length, maximum length |
| `MULTIPLE_CHOICE` | Ordered option labels; add, rename, remove, reorder |
| `CHECKBOXES` | Ordered option labels; add, rename, remove, reorder; nullable minimum and maximum selections |
| `DROPDOWN` | Placeholder and ordered option labels; add, rename, remove, reorder |
| `EMAIL` | Placeholder |
| `NUMBER` | Placeholder, nullable minimum and maximum, integer-only toggle |
| `PHONE` | Placeholder |
| `URL` | Placeholder |
| `DATE` | Nullable minimum and maximum date |
| `RATING` | Scale and style (`stars` or `numbers`) |
| `OPINION_SCALE` | Minimum, maximum, nullable minimum and maximum endpoint labels |
| `YES_NO` | Explain that this type has no additional settings; provide no fake controls |

Keep draft entry flexible where the current schema allows it: an editor may temporarily clear an option label or a nullable value while typing. The UI should explain schema errors, avoid coercing malformed input into misleading values, and allow correction without losing the draft. Do not invent respondent-time behavior in this milestone.

## UX and accessibility

- Keep the type name visible in the selected question editor.
- Group type-specific controls under a clear heading such as “Answer settings”.
- Use semantic labels and native controls; every input, checkbox, select, and option action needs an accessible name.
- Option rows expose stable order, a labeled text input, and explicit move-up/move-down and remove buttons. Keep keyboard operation available; do not require drag-and-drop for option management.
- Disable removal/reorder controls when the action cannot apply, and announce meaningful updates/errors with existing status conventions without adding duplicate live regions.
- Respect existing light/dark tokens, focus styling, reduced-motion preferences, and responsive layouts.
- Show limits and nullable semantics clearly (for example, blank minimum means “no minimum”). Avoid color-only validation cues.
- VIEWER access stays read-only. Server authorization remains authoritative even if a client bypasses disabled controls.

## Validation and save behavior

- Maintain controlled state in the canonical definition and use typed config updates keyed by question type.
- Validate changed config with the corresponding registry config schema and validate the full definition with `formDefinitionSchema` at the save boundary.
- Do not silently clamp values, reorder bounds, remove fields, regenerate existing option IDs, or discard a locally invalid value.
- Keep a dirty indication based on comparison with the last successful save snapshot. Successful save advances the revision and snapshot; failed validation, network/service errors, or revision conflicts leave current inputs intact and dirty.
- Expose generic safe messages for server errors. Do not show raw Zod paths, serialized definitions, SQL errors, or tenant information.
- The backend continues to re-check session, active workspace, membership, form policy, and revision.

## Dependencies

Expected: no new packages. React, TypeScript, Zod 4, existing UI primitives, Vitest, and Playwright are already present. Prefer native inputs for this structured configuration UI. Do not add a rich-text editor, generic form-builder package, JSON editor, or component library solely for these controls.

During implementation, verify any library/API behavior against current official documentation or Context7 if those tools are available. The project already uses the current `@dnd-kit/react` integration for question ordering; option ordering can use explicit accessible controls without adding another drag system.

## Testing plan

### Unit tests (Vitest)

- Config mutation helper updates only the target question, preserves all unrelated definition data and stable IDs, and leaves the input immutable.
- A config from the wrong question type, unknown key, invalid bound, invalid enum, or overlong text is rejected safely.
- Option add/edit/remove/reorder preserves order and stable IDs; a newly added option gets a unique ID; duplicate option IDs cannot be persisted.
- Nullable numeric/date fields map empty values to `null` and valid values to the intended number/date representation.
- Reducer handles config updates for each discriminated-union family without changing the selected question.
- Every registered type has an editor mapping; `YES_NO` renders a no-settings message instead of controls.

### UI tests

- Exercise each config family: text constraints, choice options, checkbox selection bounds, numeric settings, date bounds, rating scale/style, opinion-scale labels, and no-settings type.
- Verify accessible labels, keyboard-reachable option controls, inline invalid values, and read-only viewer behavior.
- Verify edits survive an invalid save attempt and a server conflict/error.

### Playwright E2E

- Create/open a draft, add questions spanning all config families, edit representative fields, edit and reorder choice options, and save.
- Reload and assert saved config values/order and the incremented revision state.
- Submit invalid config and confirm it is rejected without replacing the prior persisted revision or losing the visible local draft.
- Verify VIEWER cannot mutate controls and direct requests remain protected by service authorization (reuse existing service integration coverage where it already proves this boundary).
- Cover a narrow viewport and keyboard-only option editing; avoid brittle coordinate-only interactions.
- Keep all existing auth, dashboard, workspace, forms, and MVP-08 builder journeys passing.

### Required project checks

Run the scripts actually present in `package.json` and report results:

| Check | Command |
| --- | --- |
| Format | `pnpm format:check` |
| TypeScript | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration tests | `pnpm test` and the explicitly gated DB suite when a safe DB is available |
| Database sanity | `pnpm db:check` |
| Local browser E2E | `pnpm test:e2e` |
| BrowserStack Automate | `pnpm test:browserstack` / configured BrowserStack Playwright MCP flow when available and requested by the implementation environment |
| Production build | `pnpm build` |

No schema change is expected. If implementation reveals a required schema change, stop and document the contract conflict before altering the versioned definition or adding a migration.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, this plan, MVP-07, and MVP-08; inspect current builder state, mutations, registry schemas, tests, scripts, and Git status.
2. Confirm installed React/Next/Zod/dnd-kit versions and consult current official docs/Context7 for APIs used; do not add packages without a concrete gap.
3. Design a typed pure config-update and option-manipulation contract based on the existing discriminated union and strict schemas.
4. Add unit tests for config mutation, option identity/order, malformed inputs, and reducer behavior.
5. Implement focused config controls for all 13 registry entries and connect them to the shared builder reducer/state.
6. Add accessible inline validation and preserve local drafts through validation/save/conflict failures; keep manual save and revision handling.
7. Add UI and Playwright coverage for every config family, permissions, persistence, invalid input, keyboard access, and mobile layout.
8. Update README and this document with implementation/verification evidence.
9. Run format, typecheck, lint, unit/integration tests, DB sanity, local E2E, BrowserStack E2E, and build; review security boundaries and the final diff.

## Risks and mitigations

- **Discriminated config typing:** Keep updates generic over the selected question's type and rely on inference. Do not use `any` or cast arbitrary records into config types.
- **Temporarily invalid edits:** Min/max values can be transiently inconsistent while editing. Keep local draft values visible and prevent persistence until the entire schema validates; never silently normalize user input.
- **Option identity:** Editing/reordering labels must preserve option IDs. Only explicit add creates an ID; cloning behavior remains owned by existing duplicate logic.
- **Builder component growth:** Isolate the per-type control UI and pure mutation helpers rather than expanding the main builder component into a large conditional tree.
- **Question count:** Thirteen types have similar but distinct controls. Test all registry types and keep the rendering map exhaustive so a new registry entry cannot silently render no editor.
- **Scope overlap:** Do not implement autosave/undo/redo (MVP-10), themes (MVP-11), preview (MVP-12), or respondent behavior (MVP-13 onward).
- **Authorization:** Client-side read-only state is only presentation. Keep the existing server action/service authorization and stale-revision compare-and-increment unchanged.

## Definition of done

- Each of the 13 registered question types has a complete, accessible configuration experience matching its v1 schema.
- Choice options can be added, edited, removed, and reordered without unstable IDs or loss of local input.
- Config changes are immutable, typed, schema-validated, and saved through the existing revision-aware server path.
- Invalid local configs, server errors, and stale revisions do not lose edits or overwrite newer persisted data.
- Viewer/tenant boundaries remain enforced on the server.
- No changes to the v1 envelope, database schema, publishing, public renderer, preview, autosave, or history scope are introduced.
- Unit, UI, DB integration (when available), local E2E, and BrowserStack outcomes are accurately recorded.
- Formatting, typecheck, lint, tests, database sanity, build, and requested browser checks are reported honestly; no critical failure is marked complete.
- README and this plan's delivery record describe the finished config contract and any limitations.

## Delivery record

### Summary and architecture

Implemented schema-backed configuration controls for all 13 registered question types. Configuration edits and choice-option operations use immutable helpers and the existing shared builder state; save validation continues through the canonical definition schema and revision-aware save action. Invalid drafts remain visible and block save until corrected. Choice option IDs remain stable through edits and reordering.

No new dependencies, database changes, migrations, API endpoints, or changes to the v1 definition envelope were needed. The README now documents the editor behavior.

### Files changed

- `src/lib/form-definition/mutations.ts`, `question-registry.ts`, and `index.ts`: typed immutable configuration and option operations.
- `src/features/form-builder/builder-state.ts` and `components/question-config-editor.tsx`: reducer actions and controls for each registered type.
- `src/features/form-builder/components/form-builder.tsx`: editor integration and validation/save state.
- `src/lib/form-definition/mutations.test.ts` and `src/features/form-builder/builder-state.test.ts`: mutation and reducer coverage.
- `e2e/forms.spec.ts`: configuration, persistence, invalid draft, conflict, keyboard, and mobile coverage.
- `README.md`: builder configuration documentation.

### Documentation and dependencies

Read `building-components`, `vercel-react-best-practices`, and `shadcn` skills. Read the installed Next.js App Router guidance and consulted current official React, shadcn, and BrowserStack Playwright documentation. Context7 and BrowserStack MCP tools were unavailable in this environment; BrowserStack Automate was run through the installed Playwright SDK instead. No package changes.

### Verification

| Check | Result |
| --- | --- |
| Format (`pnpm format:check`) | PASS |
| TypeScript (`pnpm typecheck`) | PASS |
| Lint (`pnpm lint`) | PASS |
| Unit/integration (`pnpm test`) | PASS, 73 passed and 11 DB-gated skipped |
| DB integration (`RUN_DB_INTEGRATION_TESTS=1 pnpm test`) | PASS, 84/84 |
| Database sanity (`pnpm db:check`) | PASS |
| Local browser E2E (`pnpm test:e2e`) | PASS, 17/17; focused editor/conflict journeys also passed after final accessibility adjustment |
| BrowserStack Automate | PASS, 17/17 on Windows 11 / latest Chrome ([build report](https://automate.browserstack.com/dashboard/v2/builds/3a85478964425b9194ab7aab2584dfe01705ad72)) |
| Production build (`pnpm build`) | PASS |

### Security review and remaining issues

The existing server action/service remains the authorization and validation boundary; this MVP did not change it. Viewer controls remain read-only in the UI, and current permission E2E coverage passed. No known MVP-09 issues remain. The BrowserStack run emitted a warning that its optional accessibility automation session was unavailable; Playwright browser tests themselves completed successfully.

### Commits

- `39cc55c docs(mvp-09): add question configuration plan`
- Implementation, E2E coverage, and this delivery record are committed separately as part of this delivery.

The feature branch is pushed to `origin` after verification.

## Next MVP

MVP-10 adds robust builder state management, undo/redo, debounced autosave, unsaved-change recovery, retry behavior, and conflict UX. It should reuse the typed configuration state and revision-aware save path established here.

---

**End of MVP-09.**

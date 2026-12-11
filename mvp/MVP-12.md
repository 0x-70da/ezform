# MVP-12: Form Preview & Validation

## Status

Implemented on `feat/mvp-12-preview-validation`. Verification: format, typecheck, lint, unit tests (111 passed, 11 DB-gated skipped by default), DB-gated suite (122 passed), database check, local Playwright (21/21), and production build — all PASS. BrowserStack Automate: 20/21 on the full run (the single failure was a remote timing flake in the pre-existing password-reset test; a focused remote rerun passed, and it passes locally); the new preview journey passed remotely. No new packages, schema changes, or migrations. Context7 and BrowserStack MCP servers were not exposed in the implementation environment, so current official docs were consulted directly and BrowserStack was driven through the project's installed SDK with credentials supplied via a private prompt (never written to the repo).

## Product outcome

An authorized workspace member can open a read-only preview of a form's saved draft definition — rendered in its chosen layout with its theme, welcome screen, questions, and thank-you screen — and can see exactly what would block publishing. The builder surfaces the same issues live, with a jump-to-question action, so incomplete drafts can be fixed before MVP-16 publishing exists.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §6.4 (publishing rules), §7.2/§9 (builder preview vs. renderer independence), §12.4 (publishing validation), §33 roadmap, and §35 success criteria.
2. `AGENTS.md`, especially Form Engine, Frontend, Validation, Security, and Testing standards.
3. `mvp/MVP-07.md` (draft validity is deliberately lenient; completeness belongs here and to MVP-16), `mvp/MVP-09.md` (invalid-draft handling), `mvp/MVP-10.md` (builder store/autosave), and `mvp/MVP-11.md` (v2 theme contract, presets, contrast helpers, delivery record).
4. Current code: `src/lib/form-definition/*` (schema, registry, theme), `src/features/form-builder/*` (builder shell, store, appearance editor), `src/app/(dashboard)/forms/[formId]/page.tsx` and `.../builder/page.tsx`, `src/server/modules/forms/*`, and `e2e/forms.spec.ts`.
5. Verify installed Next.js/React/shadcn APIs against current official docs or Context7 if available. No new packages are expected.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-11 shipped the v2 theme contract, five contrast-checked presets, an Appearance panel, and a static theme sample (not a form preview). Animated transitions are explicitly planned for MVP-14.
- There is no preview route, no respondent-style question rendering, and no publish-readiness validation. Draft schema validation (MVP-07) intentionally allows blank titles, empty choice lists, and zero questions.
- `getFormDefinition` already enforces view-level authorization and returns the validated saved definition + revision. The builder holds invalid question-config drafts locally (MVP-09) and invalid theme-contrast edits as blocked drafts (MVP-11); both pause autosave.
- Question types, defaults, and limits come from the MVP-07 registry. Layout (`conversational`/`classic`), progress, and welcome/thank-you screens exist in the definition but have no settings editor UI yet.

## Product decisions

1. **Preview is an authenticated page over the saved draft.** Add `/forms/[formId]/preview` inside the `(dashboard)` route group. It server-loads form metadata and the validated definition through the existing services (`view` capability, so VIEWERs can preview). There is no public URL, no slug exposure, and no answer submission.
2. **Preview shows the last saved definition.** The builder's Preview action is disabled while the editor is dirty, saving, retrying, in error/conflict, or holding invalid config/theme drafts — with the reason in its label/title. This keeps "what you preview is what is saved" deterministic without a client-state preview API.
3. **Publish-readiness is one pure, reusable function.** Add `validateForPublishing` in the isomorphic definition module (`src/lib/form-definition/publish-validation.ts`). It returns structured issues (`code`, `message`, optional `questionId`) and `ready = issues.length === 0`. Draft autosave keeps using the lenient v2 schema; readiness is stricter and is the same function MVP-16 publishing will call. No duplicate rule lists in components or server code.
4. **Readiness rules are errors only in this MVP.** Form-level: empty form title (when metadata is supplied), zero questions, enabled welcome screen with blank title, blank thank-you title, and any theme contrast issue (reusing `getThemeContrastIssues`). Per-question, in array order: blank title; choice questions with zero options; choice questions with any blank option label; duplicate option labels within a question (trimmed, case-insensitive); checkboxes whose `minSelections` exceeds the option count. Schema-level bounds (min ≤ max, date ranges, scales) remain draft-schema rules and are not re-listed.
5. **The builder shows readiness live; the preview page shows it for the saved draft.** A readiness panel in the builder computes issues from the current definition (plus the existing invalid-config-draft state, which is not fully represented in the stored definition) and offers a "go to" action that selects the offending question. When there are no issues it says so plainly — without a Publish button or any implication that publishing exists (MVP-16). The preview page lists saved-draft issues in a banner but still renders the preview.
6. **Preview rendering starts a renderer registry, owned by the renderer domain.** Create `src/features/form-renderer/` with a question-type registry keyed by the MVP-07 `QuestionType`s. MVP-12 components are read-only (`disabled` controls, no answer state, no validation). MVP-13 extends the same registry for the interactive public renderer instead of forking per-type components. Builder components must not be reused as respondent controls.
7. **Both layouts render in preview; conversational preview is a simple step-through.** Classic preview stacks welcome (when enabled), all questions, and the thank-you screen. Conversational preview steps welcome → one question → thank-you with Back/Continue navigation and a progress bar when `showProgress` is on — no animation, no answer retention, no validation gating. Animated, validated conversational behavior remains MVP-14 on the public renderer; keep preview navigation isolated in one small component so MVP-13/14 can replace it without touching the registry.
8. **Theme application uses shared enum mappings.** Extract the font-stack/font-size/radius mappings currently local to the Appearance sample into typed helpers in `src/lib/form-definition/theme.ts` and reuse them in both places. Preview containers use validated theme colors via inline styles built only from those mappings — no arbitrary CSS from definition data.
9. **No settings editors creep in.** Layout, progress, back-navigation, and welcome/thank-you text have no editing UI in this MVP (validation covers their values; defaults are valid). Adding settings panels belongs to later milestones.
10. **No schema, migration, dependency, or authorization changes.** Preview uses existing `view` capability; readiness is a pure function. Publishing, public slugs, submissions, logic, and analytics stay in their designated MVPs.

## Scope

### Included

- Pure `validateForPublishing` with unit tests covering every rule, ordering, and the ready case.
- Shared theme style-mapping helpers in the definition module (appearance sample refactored to use them).
- Authenticated `/forms/[formId]/preview` page: server load with existing not-found handling, preview banner, readiness summary, and links back to form details/builder.
- Renderer registry with read-only components for all 13 question types, composed for classic (stacked) and conversational (step-through) preview layouts, honoring welcome/thank-you screens, `showProgress`, and theme.
- Builder readiness panel computed from live state, with go-to-question selection; Preview action in the builder header and a Preview link on the form details page.
- E2E coverage: incomplete draft issues in builder, fix-to-ready flow, preview content in both layouts (classic via seeded definition, following the existing structure-test pattern), reload persistence, and read-only behavior.
- README note and this plan's delivery record updated after implementation.

### Explicitly out of scope

- Publishing, closing/reopening, immutable versions, public URLs/slugs, or any public route (MVP-16).
- Interactive answers, answer validation, submission endpoints, or response persistence (MVP-13/17).
- Conversational animation/transitions and focus choreography of the public renderer (MVP-14); classic public layout (MVP-15).
- Conditional logic preview semantics (MVP-20). Preview shows all questions regardless of any future logic.
- Form settings editors (layout/progress/screens) beyond what validation reads.
- Sharing, embed, templates, analytics, notifications, or AI.
- Changes to draft schema leniency, autosave behavior, recovery format, or workspace/role policy.

## Architecture and file plan

```text
src/
├── lib/form-definition/
│   ├── publish-validation.ts        # NEW: validateForPublishing + issue types
│   ├── publish-validation.test.ts   # NEW: rule matrix
│   ├── theme.ts                     # + font/radius style-mapping helpers
│   └── index.ts                     # exports
├── features/form-renderer/
│   ├── question-renderer-registry.tsx  # NEW: per-type read-only components
│   ├── preview-form.tsx                # NEW: layout switch, screens, theme shell
│   └── preview-conversational.tsx      # NEW: isolated step-through navigation
├── features/form-builder/
│   ├── components/form-builder.tsx     # Preview action + readiness panel wiring
│   ├── components/publish-readiness.tsx # NEW: live issue list / ready state
│   └── components/appearance-editor.tsx # use shared theme mappings
└── app/(dashboard)/forms/[formId]/
    ├── page.tsx                     # add Preview link (all viewers)
    └── preview/page.tsx             # NEW: server load + banner + PreviewForm
```

Server code is unchanged: the preview page composes `requireSession`, `getWorkspaceContext`, `getForm`, and `getFormDefinition` exactly like the builder page, with `instant = false`. Readiness on the server page is computed by the same pure function from the saved definition.

## Validation contract

```ts
type PublishIssue = {
  code:
    | "FORM_TITLE_REQUIRED"
    | "NO_QUESTIONS"
    | "WELCOME_TITLE_REQUIRED"
    | "THANK_YOU_TITLE_REQUIRED"
    | "THEME_CONTRAST"
    | "QUESTION_TITLE_REQUIRED"
    | "CHOICE_OPTIONS_REQUIRED"
    | "OPTION_LABEL_REQUIRED"
    | "DUPLICATE_OPTION_LABELS"
    | "MIN_SELECTIONS_EXCEEDS_OPTIONS";
  message: string;
  questionId?: string;
};

validateForPublishing(
  definition: FormDefinition,
  meta?: { title: string },
): { ready: boolean; issues: PublishIssue[] }
```

Rules and ordering:

1. `FORM_TITLE_REQUIRED` — only when `meta` is supplied and `meta.title.trim()` is empty.
2. `NO_QUESTIONS` — `questions.length === 0` (question-level rules then skip).
3. `WELCOME_TITLE_REQUIRED` — `welcomeScreen.enabled && title.trim()` empty.
4. `THANK_YOU_TITLE_REQUIRED` — `thankYouScreen.title.trim()` empty.
5. `THEME_CONTRAST` — one issue per `getThemeContrastIssues` result, naming the field and measured ratio.
6. Per question, in definition order:
   - `QUESTION_TITLE_REQUIRED` — `title.trim()` empty.
   - `CHOICE_OPTIONS_REQUIRED` — choice type with `options.length === 0`.
   - `OPTION_LABEL_REQUIRED` — any option with blank/whitespace label (one issue per question).
   - `DUPLICATE_OPTION_LABELS` — duplicate trimmed, case-insensitive labels within the question.
   - `MIN_SELECTIONS_EXCEEDS_OPTIONS` — checkboxes with non-null `minSelections > options.length`.

Messages are plain-language and include the question title (or "Untitled question") and the field to fix. Trimming is used only for emptiness checks; definitions are never rewritten by validation.

## Preview rendering specification

- **Banner/header:** form title, status badge, "Preview" label, and a notice that this is the saved draft, answers are not saved, and the form is not published. Readiness issues (if any) are listed above the preview; the preview still renders.
- **Classic:** welcome screen section when enabled (title/description), every question as a titled section (title, description, required marker, read-only control per type), thank-you section last. No submit button.
- **Conversational:** step sequence welcome (when enabled) → each question alone → thank-you. Back/Continue buttons move between steps; `allowBackNavigation: false` hides/disables Back. A progress bar (or steps/minimal treatment from `progressStyle`, simplified to a bar) shows when `showProgress` is true. Controls stay disabled; Continue never validates or stores anything.
- **Per-type read-only controls:** text/email/phone/url/number/date use disabled inputs with the configured placeholder; long text uses a disabled textarea; multiple-choice uses disabled radios, checkboxes use disabled checkboxes, dropdown a disabled select — all labels from option data; rating shows the configured scale (stars or numbers) as disabled buttons/numbers; opinion scale shows min→max buttons with endpoint labels; yes/no shows disabled Yes/No buttons. Unknown types cannot occur (registry is exhaustive over `QuestionType`); the registry lookup must still fail soft with a visible "unsupported question" fallback rather than crashing the page.
- **Theming:** container background/text/primary colors, font stack, type scale, and corner radius come from the shared mapping helpers. Inputs/buttons honor `inputStyle`/`buttonStyle` only through those allowlisted mappings (same approach as the MVP-11 sample).
- **Empty/edge states:** zero questions renders screens plus a "No questions yet" notice; blank question titles render as "Untitled question" (matching the builder) so readiness issues remain understandable.

## UX, accessibility, and security

- Preview controls are `disabled` (not focusable) with visible labels; question headings form a logical outline; required state is text, not color alone.
- Conversational Back/Continue are real buttons with accessible names; step changes do not move focus aggressively in preview (no validation exists to fail), and the progress indicator exposes `aria-valuenow`-style progress or is marked decorative with a text step count ("Question 2 of 5").
- All definition text renders as plain text. Theme styles are built only from validated colors and enum mappings — never interpolated arbitrary CSS.
- The preview page is inside the authenticated shell; cross-workspace or missing forms follow the existing builder-page `notFound()` behavior. No definition data is exposed to anonymous requests, and no public caching headers/routes are introduced.
- Builder readiness panel: issues are a list with per-issue actions where a `questionId` exists (selecting that question in the builder); form-level issues have no action. The panel is read-only for VIEWERs (selection is non-mutating and remains available). The ready state uses a status role once, without duplicating the save-status live region.
- Responsive: classic stacks on mobile; conversational controls are touch-sized; no horizontal overflow at narrow widths (existing E2E viewport checks cover the shell patterns).

## Dependencies

Expected: none. Reuse React, the MVP-07 registry, MVP-11 theme helpers, existing shadcn/Base UI primitives, Vitest, and Playwright.

## Testing plan

### Unit tests (Vitest)

- `publish-validation.test.ts`: ready canonical definition; each rule fires with the expected code/questionId; ordering (form-level before per-question, questions in array order); duplicate-label case/whitespace handling; checkboxes `minSelections` boundary (equal to option count is ready, above is an issue); welcome-disabled blank title is ready; theme contrast issues reuse measured ratios; blank-but-whitespace titles/options count as empty; validation does not mutate the definition.
- Theme mapping helpers: every enum value maps to a non-empty stack/size/radius (extend `theme.test.ts`).
- Existing suites (schema, mutations, builder store/state, recovery, service integration) must keep passing unchanged.

### Playwright E2E (`e2e/forms.spec.ts`)

- Create a form, open builder, add a choice question: readiness panel shows title + option-label issues; "go to" selects the question; fix title and labels; panel reaches the ready state; wait for autosave.
- Open preview from builder: banner visible, question title/options rendered read-only (controls disabled), thank-you screen visible in classic-seeded variant.
- Conversational seeded/created form: step Back/Continue moves between welcome/question/thank-you; progress text updates; `allowBackNavigation` respected only if easily seeded.
- Classic via DB-seeded definition (existing pattern): all questions visible stacked, welcome heading shown when enabled.
- Zero-question form: preview shows the empty notice and `NO_QUESTIONS` issue; builder panel matches.
- VIEWER (extend the existing invited-viewer workspace case if practical): preview opens read-only; builder mutation controls remain disabled.
- Keep all existing auth/dashboard/forms/builder/appearance cases passing.

### Required checks

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test
RUN_DB_INTEGRATION_TESTS=1 pnpm test
pnpm db:check
pnpm test:e2e
pnpm test:browserstack   # when credentials are available; otherwise report BLOCKED
pnpm build
```

## Acceptance criteria

- `/forms/[formId]/preview` renders the saved, validated draft for every workspace role with view access, inside the dashboard shell, with a clear not-published/not-saved banner.
- All 13 question types render read-only respondent-style controls in both layouts; welcome/thank-you screens and progress behavior follow the definition.
- `validateForPublishing` implements every listed rule with stable codes and ordering, covered by unit tests.
- The builder panel mirrors readiness live (including invalid config/theme draft states), supports go-to-question, and shows a truthful ready state with no publish action.
- Preview action gating in the builder (disabled while dirty/invalid) is deterministic and tested via the saved-state wait.
- No public route, answer handling, publishing, settings editors, schema/migration/dependency changes are introduced.
- All required checks pass, or unavailable ones are reported as BLOCKED with the reason.

## Risks and mitigations

- **Renderer duplication with MVP-13:** registry components live in the renderer domain with an explicit read-only mode; MVP-13 extends rather than forks them. Builder editors are never reused as respondent controls.
- **Conversational preview scope creep:** navigation is a small isolated component with no animation/validation/answers; MVP-14 owns the real experience on the public renderer.
- **Readiness divergence at publish time:** MVP-16 must call this same function; codes are stable strings designed for reuse.
- **Live-definition validity:** the builder may hold transient invalid drafts; readiness reads the typed definition plus explicit invalid-draft flags instead of assuming schema validity, and never persists from the panel.
- **Unfixable-in-UI issues:** welcome/thank-you/layout have no editors yet; their defaults are valid, and panel copy for form-level issues avoids a dead "fix" action.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-07/09/10/11, and inspect the builder shell, theme module, registry, and forms pages on the current branch.
2. Extract shared theme style mappings; keep the Appearance sample visually unchanged.
3. Implement `validateForPublishing` with its unit-test matrix first.
4. Build the renderer registry and classic/conversational preview composition; add the preview page and entry links.
5. Wire the builder readiness panel and Preview-action gating.
6. Add E2E coverage (builder readiness loop, both preview layouts, empty form, viewer read-only).
7. Update README and this delivery record; run all configured checks and record results, including BrowserStack availability.

## Definition of done

- Editors and viewers can preview the saved draft in both layouts and see publication-blocking issues in the builder and on the preview page.
- Validation logic exists exactly once, is unit-tested per rule, and is ready for MVP-16 to reuse.
- No publishing, public access, answer collection, or settings-editor scope is introduced.
- Relevant tests pass or are accurately reported; documentation records final behavior and limitations.

## Delivery record

### Validation

`validateForPublishing(definition, meta?)` lives in `src/lib/form-definition/publish-validation.ts` and returns `{ ready, issues }` with stable codes: `FORM_TITLE_REQUIRED` (only when metadata is supplied), `NO_QUESTIONS`, `WELCOME_TITLE_REQUIRED` (enabled welcome with blank title), `THANK_YOU_TITLE_REQUIRED`, `THEME_CONTRAST` (one per failing pair, with measured ratio), `QUESTION_TITLE_REQUIRED`, `CHOICE_OPTIONS_REQUIRED`, `OPTION_LABEL_REQUIRED` (one per question, with blank count), `DUPLICATE_OPTION_LABELS` (trimmed, case-insensitive), and `MIN_SELECTIONS_EXCEEDS_OPTIONS`. Form-level issues come first, then per-question issues in definition order. All severities are errors in this MVP; the pure function is the single rule list MVP-16 publishing will reuse.

### Preview and renderer registry

`src/features/form-renderer/question-renderer-registry.tsx` maps all 13 `QuestionType`s to read-only controls (disabled inputs/selects, radio/checkbox groups, rating/opinion/yes-no buttons) plus a `PreviewQuestion` section wrapper (plain-text title/description, text required marker). `PreviewForm` applies the saved theme through shared helpers (`getThemeFontStack`, `getThemeFontSize`, `getThemeBorderRadius` — extracted from the Appearance sample into `theme.ts`) and renders classic stacked screens or delegates to `PreviewConversational`, an isolated step-through (welcome → questions → thank-you, progress bar/text when `showProgress`, Back gated by `allowBackNavigation`, focus moved to the step heading after the first). No answers are stored or submitted; there is no submit control.

The preview page (`/forms/[formId]/preview`) server-loads the saved draft with the existing view authorization, shows a not-published/not-saved banner, and lists readiness issues for the saved definition while still rendering. The builder header Preview action is disabled while edits are dirty, saving, in error/conflict, or holding invalid config/theme drafts; the readiness panel computes from live builder state, includes the invalid-config-draft state, and selects the offending question via "Go to question". The form details page links to preview for every viewer.

### Files changed

- `src/lib/form-definition/publish-validation.ts` + `.test.ts` (new): pure readiness validation and rule-matrix tests.
- `src/lib/form-definition/theme.ts` / `index.ts`: shared style-mapping helpers and exports.
- `src/features/form-renderer/` (new): question preview registry, classic/conversational preview composition.
- `src/app/(dashboard)/forms/[formId]/preview/page.tsx` (new): authenticated preview page.
- `src/app/(dashboard)/forms/[formId]/page.tsx`: Preview form link for all viewers.
- `src/features/form-builder/components/publish-readiness.tsx` (new) and `form-builder.tsx`: readiness panel, Preview action gating.
- `src/features/form-builder/components/appearance-editor.tsx`: uses shared theme mappings (no visual change).
- `e2e/forms.spec.ts`: readiness-to-ready builder loop, conversational step-through, classic stacked preview via seeded definition, empty-form preview.
- `e2e/workspaces.spec.ts`: invited VIEWER can open the preview read-only.
- `README.md`: documents preview and readiness.

### Dependencies, database, and security

No new packages, tables, columns, or migrations. Preview uses the existing `view` capability and `getFormDefinition` read path; cross-workspace/missing forms 404 exactly like the builder. Definition text renders as plain text; theme styles are built only from validated colors and allowlisted enum mappings. No public route exposes draft definitions.

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS — 111 passed, 11 DB-gated skipped |
| DB-gated suite | PASS — 122 passed |
| Database sanity | PASS |
| Local Playwright | PASS — 21/21 |
| BrowserStack Automate | 20/21 — preview journey passed; focused rerun of the one flaky pre-existing password-reset case passed (https://automate.browserstack.com/dashboard/v2/builds/2c6f5df5f009f96e3d316833358c6ecf5109ef51) |
| Production build | PASS |

BrowserStack build: https://automate.browserstack.com/dashboard/v2/builds/55d19e2f44c418221067c59ae964e32a90e8a584

### Known limitations

- Preview always shows the last saved definition; unsaved builder edits are intentionally excluded (the builder Preview action is disabled until autosave settles).
- Conversational preview navigation is a static step-through with disabled controls — no validation, answers, or animation. The interactive public renderer (MVP-13) and animated transitions (MVP-14) build on this registry.
- Welcome/thank-you/layout/progress values are validated but have no settings editors yet; defaults are valid, so readiness issues for them only arise from seeded/imported definitions.
- Readiness has no warning-only severity yet; every issue blocks the ready state.

## Next MVP

MVP-13 builds the public form renderer foundation (public route, published snapshot loading, interactive registry modes, shared answer validation contract) on the registry and theme mappings established here. MVP-14 then adds the conversational experience and animated transitions; MVP-16 reuses `validateForPublishing` as the publish gate.

---

**End of MVP-12.**

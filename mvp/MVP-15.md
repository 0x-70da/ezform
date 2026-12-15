# MVP-15: Classic Form Experience

## Status

Implemented on `feat/mvp-15-classic` (stacked on the MVP-13/MVP-14 branches). Verification: format, typecheck, lint, unit tests (130 passed, 16 DB-gated skipped by default), DB-gated suite (146 passed), database check, local Playwright (28/28), and production build — all PASS. BrowserStack results are recorded in the delivery record below. No new packages and no database changes. BrowserStack credentials were supplied via a private prompt (never written to the repo) and the suite ran through the project's SDK.

## Product outcome

A respondent opening a published classic form sees a clean single-column page: themed header with welcome copy, each question in its own surface, an honest progress indicator in the form's chosen style, a sticky Submit bar that always shows answered progress, and — after a failed submit — a fix-list that jumps straight to each invalid question. Long forms stay scannable and completable on mobile without hunting for the Submit button.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §9.1 (classic mode), §9.2 (renderer requirements), §11 (themes), §12 (settings), and §33 roadmap.
2. `AGENTS.md`, especially Form Engine, Frontend, Validation, Security, Code Quality, and Testing standards. Forms use React Hook Form + Zod.
3. `mvp/MVP-13.md` and `mvp/MVP-14.md` **delivery records** (shipped): stacked baseline, mode-aware registry, `QuestionSection` wrapper, generated answer schema, shared `FormProgress`, hydration-gated Submit.
4. Current code: `src/features/form-renderer/public-form.tsx` (classic body lives here today), `public-conversational-form.tsx`, `question-renderer-registry.tsx`, `form-progress.tsx`, `preview-form.tsx`, and `src/lib/form-definition/answer-validation.ts`.
5. Verify installed React Hook Form APIs (`watch`, `formState.errors`, `trigger`) via current docs/Context7 if needed. No new library APIs are expected beyond what MVP-13/14 already use.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-13 shipped the classic layout as a simple stacked baseline inside `PublicForm`: header, optional welcome section, `QuestionSection`s (headingLevel 2), Submit button at the end. MVP-14 added the conversational shell beside it; `PublicForm` still owns the classic JSX inline.
- Registry controls already honor theme `inputStyle`/`buttonStyle`/`borderRadius`/`fontFamily`/`fontScale` via shared pure helpers. `progressStyle` (`bar | steps | minimal`) is **not** honored anywhere yet — conversational and preview render a bar regardless (recorded MVP-14 limitation).
- Classic validation today: inline per-question errors (MVP-13 pattern) and focus-to-first-invalid on failed submit. There is no error summary, no answered-progress, no sticky submit, and no required-field legend.
- The authenticated preview has its own classic stacked rendering (`preview-form.tsx`) that intentionally stays simple and must not regress.

## Product decisions

1. **Extract a classic shell; `PublicForm` becomes a pure switch.** Move the classic body into `public-classic-form.tsx` (parity with `public-conversational-form.tsx`): `PublicForm` keeps the shared RHF setup, schema, hydration gate, submitted/thank-you state, and layout switch; shells render header/progress/questions/actions. Classic behavior from MVP-13 is preserved as the floor — every MVP-13 classic assertion must keep passing unless a decision below explicitly changes copy/structure.
2. **Question cards, themed surfaces.** Each classic question renders in its own card surface inside the shell: snapshot `backgroundColor`, a subtle border derived from the theme text color at low alpha (`${textColor}26` pattern already used for progress tracks), and the theme corner-radius token. Implemented as a `variant: "plain" | "card"` prop on the shared `QuestionSection` (default `plain`, so preview and conversational renderings are byte-identical in structure). The header/welcome block stays uncarded at the shell top, matching the conversational shell's hierarchy.
3. **Honor `progressStyle` in classic; conversational keeps the bar.** When `settings.showProgress` is true and there is at least one question, the classic shell shows progress under the header (sticky within the shell):
   - `bar`: existing shared `FormProgress` (bar + `N of M answered` text).
   - `steps`: numbered pill buttons, one per question; answered steps are filled with the primary color; clicking a pill scrolls to that question card and focuses its control (`${questionId}-control`).
   - `minimal`: thin bar (no text label), same value semantics.
   Value = answered-question count from a new pure helper (decision 6). Conversational progress remains the bar (MVP-14 behavior unchanged).
4. **Sticky submit bar.** The Submit button lives in a bar stuck to the bottom of the shell viewport (`position: sticky; bottom: 0` inside the scroll container), with the theme background at slight transparency, a top border in the theme text alpha, and — on wider screens — the answered count (`N of M answered`) opposite the button. Content gets bottom padding so the last card is never obscured. On narrow screens the bar shows Submit full-width-friendly right-aligned with the count above it if space allows; the button is always reachable without scrolling to the end.
5. **Error summary with jump links.** After a failed submit (`submitCount > 0` and errors present), render a summary above the questions: heading `Please fix N error(s)`, then one button per invalid question in definition order showing its inline message. Clicking an item scrolls that card into view (`block: "center"`, instant behavior under reduced motion via `matchMedia`) and focuses its control. The summary is a labelled group (`role="group"`, `aria-labelledby` its heading) — it is **not** auto-focused, so the existing focus-first-invalid behavior and inline `role="alert"` errors remain the single announcement path. The summary disappears as errors clear (RHF revalidation), deriving its list live from `formState.errors` filtered by definition order.
6. **Answered counting is a shared pure helper.** Add `countAnsweredQuestions(definition, answers)` to `answer-validation.ts`, using the same emptiness semantics as `validateAnswers` (missing/null/blank-string/empty-array = unanswered; `false` counts as answered for yes/no; `0` counts for numeric). The classic shell subscribes with `form.watch()` for progress/summary derivation; ≤200 questions keeps this cheap, and RHF field components remain independently controlled.
7. **Required legend.** When at least one question is required, the header shows a small muted line `* Required` (mirroring the per-question `*` markers). No legend when nothing is required.
8. **Welcome and header stay first-class.** Title (h1), description, then welcome heading/description when enabled — same copy as MVP-13 baseline. No separate Start gate in classic (that's conversational).
9. **Theme fidelity without schema changes.** Cards, sticky bar, progress variants, and summary use only existing tokens/mappings (`getThemeFontStack/Size/BorderRadius`, validated hex colors). No new definition fields, no settings editors, no arbitrary CSS from definition data. `showProgress: false` hides all progress UI in classic too.
10. **No new packages, no Motion in classic.** Classic stays static (Motion remains conversational-only, lazy-loaded). Scroll behavior respects reduced-motion via media query, not an animation library. Preview classic rendering is unchanged (plain sections, no cards/progress/summary) — convergence is a later cleanup.

## Scope

### Included

- `public-classic-form.tsx`: themed header + required legend, question cards, all three `progressStyle` variants, error summary with jump-to-question, sticky submit bar with answered count.
- `QuestionSection` `variant: "plain" | "card"` prop (default plain; preview/conversational unaffected).
- Shared theme style helpers extracted from `public-form.tsx` (`shellStyle`, `submitStyle`) into a small renderer-local module used by classic, conversational, and the switch — eliminating the duplicated style helpers between shells.
- `countAnsweredQuestions` pure helper + unit tests.
- `PublicForm` slimmed to shared setup + layout switch + thank-you state (conversational path behavior-identical).
- Playwright coverage for the classic refinements; MVP-13 classic journey and MVP-14 conversational journeys stay green.
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Publishing flow/version creation (MVP-16) and real submission (MVP-17) — the not-collecting thank-you note stays.
- Conditional logic, hidden questions, sections/page breaks as definition concepts (MVP-20/25). `steps` progress pills are navigation aids over existing questions, not definition sections.
- Conversational changes of any kind (shared `FormProgress` bar behavior included).
- Authenticated preview redesign (MVP-12 surface stays as-is beyond the shared variant default).
- New settings editors (layout/progress/back-navigation remain definition-only, read at render).
- GSAP/Three.js/WebGL, Motion in classic, analytics, embeds, or API routes.

## Architecture and file plan

```text
src/
├── lib/form-definition/
│   ├── answer-validation.ts         # + countAnsweredQuestions (pure)
│   └── answer-validation.test.ts    # + answered-count cases
└── features/form-renderer/
    ├── theme-styles.ts              # NEW: shell/submit/secondary style helpers (shared)
    ├── public-classic-form.tsx      # NEW: header, legend, progress variants, cards,
    │                                #      error summary, sticky submit bar
    ├── public-form.tsx              # slimmed: shared RHF setup + switch + thank-you
    ├── public-conversational-form.tsx  # consumes theme-styles (no behavior change)
    ├── question-renderer-registry.tsx  # QuestionSection + variant prop
    └── form-progress.tsx            # unchanged (bar variant reuses it)
```

`PublicForm` keeps owning: schema memo, `useForm`, hydration gate, `submitted` state, `focusFirstInvalid` (passed to classic for its summary/scroll logic), and the thank-you view. Classic receives the `UseFormReturn<FormAnswers>` plus `hydrated` and invalid-focus callback, mirroring the conversational shell's props.

## UX and accessibility

- Heading order: h1 form title → welcome h2 (when enabled) → question h2s → summary heading is an h2 placed before questions only while errors exist (document order change is acceptable because it appears after a submit attempt; focus is explicitly moved, so announcement order is defined).
- Error summary items are buttons with the full inline message as their label; activation scrolls (`block: "center"`) and focuses the control — the same targets as inline errors, so no new semantics to learn.
- Sticky bar never overlaps focusable content: shell content gets bottom padding ≥ bar height; the bar itself is in normal flow order after the last card.
- Progress `steps` pills are buttons with `aria-label="Go to question N: <title>"`; answered state is visual fill **plus** the count text in the bar variant/readable label — never color alone (pills also carry their number).
- `showProgress: false` removes progress entirely (classic + conversational already agree).
- Reduced motion: scroll behavior `auto` instead of `smooth`; no other animation exists in classic.
- Mobile: single column, cards full-width, sticky bar with ≥44px Submit target, no horizontal overflow at 390px.

## Testing plan

### Unit tests (Vitest)

- `countAnsweredQuestions`: empty/missing/blank variants per type; `false` and `0` count as answered; whitespace-only strings don't; checkboxes need ≥1 entry; mixed definition totals.

### Playwright E2E (`e2e/public-forms.spec.ts` additions)

- Classic journey on a seeded published classic form (extend or sibling to the MVP-13 test):
  - Required legend visible when a required question exists.
  - Submit with errors → summary lists messages in definition order; clicking the email summary item focuses the email control and scrolls it into view; fixing errors clears the summary.
  - Progress: with `progressStyle: "steps"`, pills render per question; answering a question fills its pill and updates the sticky-bar count (`1 of N answered` or equivalent); clicking a pill jumps to that question.
  - Sticky bar: after scrolling to the first question on a long seeded form, Submit remains visible in the viewport.
  - Mobile viewport: no horizontal overflow; Submit reachable.
- Regression: existing MVP-13 classic test, MVP-14 conversational tests (3), MVP-12 preview tests, and builder suites pass unchanged. Watch for the `Question N of M` progress label now appearing in classic bar mode only when `showProgress` is on (existing seed sets it true in classic test — assertions use exact text where the announcer/progress collision matters, following the MVP-14 lesson).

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

- Classic published forms render themed question cards with a required legend, honest progress in all three `progressStyle` variants, and a sticky Submit bar showing answered progress.
- Failed submits show an error summary whose items jump focus+scroll to the right controls; inline errors and first-error focus behave as in MVP-13.
- `showProgress: false` hides classic progress completely; conversational and preview rendering are unchanged.
- Theme fidelity: cards/bar/progress use only existing tokens and mappings; no definition schema changes.
- No publishing, submission, logic, sections-as-data, or settings-editor scope is introduced; classic ships no Motion code.
- All required checks pass or are explicitly reported as BLOCKED.

## Risks and mitigations

- **`form.watch()` re-render cost:** bounded by the 200-question definition cap; fields are RHF-controlled independently, so keystrokes stay local to their `Controller` in practice. If profiling disagrees, isolate the progress/summary derivation into a subscribed child component — the shell boundary already allows it.
- **Sticky bar obscuring content/focus:** content bottom padding + in-flow sticky (not fixed) keeps layout honest; E2E checks last-question visibility at mobile width.
- **Double error announcements:** summary is a plain labelled group (not `role="alert"`); inline errors remain the only alert path, matching MVP-13/14.
- **Preview divergence:** preview classic stays plain by design (decision 10); the shared `variant` default guarantees no accidental preview change.
- **Style-helper extraction churn:** conversational shell behavior must stay identical — its E2E suite is the gate.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-13/14 delivery records, and the shipped `public-form.tsx`/conversational shell.
2. Add `countAnsweredQuestions` + unit tests.
3. Extract shared theme style helpers; switch `PublicForm` and the conversational shell to them (no behavior change; run public E2E).
4. Add `QuestionSection` card variant (default plain).
5. Implement `public-classic-form.tsx` (header/legend, progress variants, summary, cards, sticky bar) and slim `PublicForm` to the layout switch.
6. Add/extend Playwright classic coverage (summary jumps, steps pills, sticky bar, mobile).
7. Update README and this delivery record; run full verification including BrowserStack when available.

## Definition of done

- Classic respondents get a polished, scannable, theme-faithful page with honest progress, a reachable Submit, and guided error recovery.
- Conversational and preview experiences are behaviorally unchanged; no submission/publishing/logic scope is introduced.
- `countAnsweredQuestions` exists once in the shared validation module; progress semantics are unit- and E2E-covered.
- Relevant tests pass or are accurately reported; documentation records final behavior and limitations.

### Classic structure

`PublicForm` is now a pure layout switch: shared RHF setup, hydration gate, submitted/thank-you state, and first-invalid focus live there; `public-classic-form.tsx` owns the classic shell and `public-conversational-form.tsx` is unchanged in behavior (both now consume shared helpers from `theme-styles.ts`: shell, submit, secondary-button, and card styles). Classic renders: header (title/description/required legend), sticky progress, welcome block, error summary (after failed submit), question **cards** (new `variant="card"` on `QuestionSection`, default plain so preview/conversational are untouched), and a sticky submit bar with the answered count.

### Progress, summary, and counting

`progressStyle` is fully honored in classic: `bar` reuses shared `FormProgress`; `minimal` renders the thin bar without its label; `steps` renders numbered pills (answered = filled primary) that scroll+focus their question. The sticky bar carries the `N of M answered` count for every variant. Counting uses the new pure `countAnsweredQuestions` in `answer-validation.ts` (same emptiness semantics as validation; `0`/`false` count as answered), also exported as `isAnswerEmpty` for per-question checks. The error summary lists invalid questions in definition order as buttons that scroll (`block: "center"`, instant under reduced motion) and focus the control; it is a labelled group, not an alert, so inline errors remain the single announcement path. It derives live from RHF errors and disappears as fields are fixed.

### Files changed

- `src/features/form-renderer/public-classic-form.tsx` (new): classic shell (header/legend, progress variants, summary, cards, sticky bar).
- `src/features/form-renderer/theme-styles.ts` (new): shared shell/submit/secondary/card style helpers.
- `src/features/form-renderer/public-form.tsx`: slimmed to shared setup + layout switch + thank-you.
- `src/features/form-renderer/public-conversational-form.tsx`: consumes shared style helpers (no behavior change).
- `src/features/form-renderer/question-renderer-registry.tsx`: `QuestionSection` card variant.
- `src/features/form-renderer/form-progress.tsx`: `showLabel`/`thin` options for the minimal variant.
- `src/lib/form-definition/answer-validation.ts` + `index.ts`: `countAnsweredQuestions`, exported `isAnswerEmpty`.
- `src/lib/form-definition/answer-validation.test.ts`: answered-count cases.
- `e2e/public-forms.spec.ts`: MVP-13 classic assertions scoped to inline alerts (summary now duplicates messages as buttons), new steps-progress/summary-jump/sticky-bar journey, minimal-progress variant check.
- `README.md`, this document.

### Dependencies, database, and security

No new packages (Motion remains conversational-only; classic imports none of it), no schema or migration changes, no settings/definition changes. Validation still flows through the generated Zod schema; the summary and progress read only RHF state. Answers remain in-memory only; nothing is persisted or transmitted (MVP-17).

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS — 130 passed, 16 DB-gated skipped |
| DB-gated suite | PASS — 146 passed |
| Database sanity | PASS |
| Local Playwright | PASS — 28/28 |
| BrowserStack Automate | Full run 27/28 — classic journeys passed; the one failure was the recurring remote socket-idle timeout in the dashboard workspace-switch case, whose focused rerun passed: https://automate.browserstack.com/dashboard/v2/builds/76bb4254d090afd905948105ed642342ad925b3a · Full run: https://automate.browserstack.com/dashboard/v2/builds/4f42ec3704d46b6c5fba82da0bc49339a3072a48 |
| Production build | PASS |

### Known limitations

- Progress `steps`/`minimal` variants are classic-only; conversational keeps the bar (MVP-14 behavior).
- The authenticated preview's classic rendering stays plain (no cards/progress/summary) — convergence is a later cleanup.
- Answered counting subscribes the classic shell to the whole form via `form.watch()`; bounded by the 200-question definition cap.
- Real submission on Submit arrives in MVP-17; until then the thank-you state carries the not-collecting note.

## Next MVP

MVP-16 adds publishing (creating the snapshots MVP-13–15 render) and public URL management. MVP-17 replaces the not-collecting thank-you state with real submission on both layouts.

---

**End of MVP-15.**

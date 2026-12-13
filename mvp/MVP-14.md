# MVP-14: Conversational Form Experience & Question Transitions

## Status

Implemented on `feat/mvp-14-conversational` (stacked on the MVP-13 branch). Verification: format, typecheck, lint, unit tests (129 passed, 16 DB-gated skipped by default), DB-gated suite (145 passed), database check, local Playwright (26/26), production build — all PASS. BrowserStack results are recorded in the delivery record below. One new dependency was added (`motion`, imported only by the conversational shell and lazy-loaded). Context7 was consulted for Motion (`AnimatePresence`, `useReducedMotion`, `MotionConfig`) and React Hook Form APIs; BrowserStack was driven through the project's SDK with credentials supplied via a private prompt (never written to the repo).

## Product outcome

A respondent opening a published form whose layout is `conversational` moves through welcome → questions → thank-you one step at a time: answers persist in the shared React Hook Form instance, each Continue validates the current question before advancing, Back returns to the previous question with its answer intact (when policy allows), progress is visible, and step changes are accompanied by a short directional transition that never blocks input and is disabled entirely under reduced-motion preferences.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §9.1 (conversational mode), §9.2 (renderer requirements), §10 (logic is later), and §33 roadmap.
2. `AGENTS.md`, especially Form Engine, Frontend, Validation, Security, and Testing standards. Forms in this codebase use React Hook Form + Zod — never hand-rolled `useState` validation.
3. `mvp/MVP-13.md` **delivery record** (shipped): registry modes, `buildAnswerSchema`/`validateAnswers`, RHF `PublicForm`, hydration-gated Submit, snapshot loader. `mvp/MVP-12.md` for the authenticated preview (out of scope here except shared progress extraction).
4. Current code: `src/features/form-renderer/*` (`public-form.tsx`, `question-renderer-registry.tsx`, `preview-conversational.tsx`, `preview-form.tsx`), `src/lib/form-definition/answer-validation.ts`, `src/app/(public)/f/[slug]/page.tsx`.
5. Current Motion documentation through Context7 before coding (`motion` package, `motion/react` imports, `AnimatePresence` custom/direction variants, `useReducedMotion`, `MotionConfig reducedMotion="user"`). Verify React 19 / Next.js 16 compatibility at implementation time against the installed versions.

If the repository conflicts with this plan, report the conflict before changing scope or architecture.

## Current baseline

- MVP-13 shipped: `/f/[slug]` public route over published snapshots, a stacked baseline `PublicForm` (both layouts render stacked today), mode-aware controlled registry controls, a separate `QuestionSection` wrapper, generated-Zod validation via React Hook Form `Controller`s, hydration-gated Submit, and a thank-you state with a not-collecting note.
- The authenticated preview has its own simple conversational step-through (`preview-conversational.tsx`) with inline progress logic — preview-only, no validation or answers.
- No motion/animation package is installed. No public conversational navigation exists; the pure navigation state machine does not exist yet.

## Product decisions

1. **Reuse the MVP-13 renderer; add a conversational shell.** `PublicForm` keeps owning the single RHF form instance (schema from `buildAnswerSchema`, `Controller` per question) and chooses the layout shell by `definition.settings.layout`: `classic` → existing stacked body (refined in MVP-15), `conversational` → new conversational shell. No forked controls, validation, or answer state.
2. **Navigation is a pure, testable state machine.** Add `src/features/form-renderer/conversational-state.ts`: steps derived from the definition (welcome when enabled, then questions in order), actions `next`/`back`, direction (`1 | -1 | 0`), and index clamped to bounds. It stores no answers (RHF owns them) and depends on no React/DOM APIs. The shell translates machine transitions into focus, announcements, and animation.
3. **Advancement is validation-gated per step.** Continue calls RHF `trigger(questionId)`; only a valid result advances the machine. Welcome step has no validation (Start always advances). The final question's Continue runs full-form validation through the existing submit path (`handleSubmit`) and lands on the existing thank-you state. Failed validation keeps the respondent on the step, shows the inline error (MVP-13 pattern), and focuses the invalid control (`${questionId}-control`, groups are `tabIndex={-1}` containers).
4. **Answers survive step unmounting.** Only the current step's `Controller` is mounted; RHF defaults (`shouldUnregister: false`) retain values for unmounted fields — verified by test (Back navigation shows the previously entered answer). Answers remain in-memory only: no storage, no network, no logging (MVP-17 owns submission).
5. **Add the `motion` package — scoped to the conversational shell.** Motion (`motion/react`: `motion.div`, `AnimatePresence` with `custom` direction and dynamic variants, `usePresence`) provides enter/exit presence semantics React lacks natively. It is imported **only** by the conversational shell (and lazily loaded, decision 8); it never enters `src/lib/form-definition/`, control components, or validation logic. GSAP is rejected for this milestone (imperative DOM animation, no presence model); Three.js/WebGL accents remain a possible future layer and are out of scope.
6. **Transitions are decorative; state is authoritative.** The machine advances synchronously on valid Continue — animation completion never commits navigation. `AnimatePresence mode="sync"` cross-fades/slides steps (opacity + ±24px, ~180ms, ease-out); exiting content is made inert for assistive technology (`aria-hidden` + `inert` via `usePresence`) and pointer-transparent. Rapid repeated Continue/Back cannot skip steps beyond one advance per validated click, lose answers, or strand exiting content; unmount cancels cleanly (Motion owns cleanup).
7. **Reduced motion means no transition, instantly.** The shell reads `useReducedMotion()` (live-updating): when reduced, it renders the plain step swap with no `AnimatePresence` presence layer — same destination, focus, and announcement behavior. `MotionConfig reducedMotion="user"` wraps the conversational shell as a second guard so any stray transform animation is disabled while opacity may remain. The no-motion path is a first-class, tested path, not a fallback afterthought.
8. **Classic forms don't pay for Motion.** The conversational shell is loaded with `next/dynamic` from `PublicForm` (client component) so stacked-layout pages don't ship the animation bundle. The loading fallback is a same-size shell placeholder to avoid layout shift. Verify bundle behavior in the production build output.
9. **Focus and announcements are shell-owned, once per step.** On successful advance/back: focus the new step heading (`tabIndex={-1}`), and update a single visually-hidden `aria-live="polite"` announcer with `Question X of Y: <title>` (welcome/thank-you variants included). Validation failure focuses the invalid control instead and does not announce a step change. Exiting steps are never focusable (decision 6).
10. **Enter advances only where it's safe.** Enter-to-continue is handled at form level for single-line inputs only (`text`, `email`, `url`, `tel`, `number`, `date`): it triggers the same validated advance and prevents default submission side effects. Textarea keeps native Enter (newlines), select/buttons/radios/checkboxes keep native keyboard behavior.
11. **Progress is shared, theme-driven, and policy-driven.** Extract the preview's progress bar/text into a shared `FormProgress` component in the renderer feature (used by public conversational now, authenticated preview after refactor). It renders only when `settings.showProgress` is true, counts question steps only (welcome excluded, thank-you = complete), and uses the snapshot theme colors/radius through the existing pure mappings. `progressStyle` variants beyond bar/steps/minimal spacing stay simplified in this milestone.
12. **Back policy is explicit.** `allowBackNavigation: false` hides the Back button and makes the machine reject `back` (defense in depth). Answers are never cleared by navigation.
13. **Preview is unchanged.** The authenticated preview keeps its simple step-through (it gains only the shared `FormProgress` extraction). Public conversational is a separate shell; converging them is a later cleanup, not this milestone.

## Scope

### Included

- Pure navigation state machine (`conversational-state.ts`) with unit tests (bounds, direction, welcome offset, back-policy rejection, no skipped steps on repeated actions).
- `PublicForm` refactor: shared RHF setup once, layout switch, classic body extracted unchanged (MVP-13 behavior preserved), conversational shell lazily loaded.
- Conversational shell: welcome step, one question per step via registry `Controller`s, Back/Continue/Start controls, per-step validation with focus-on-error, final-step full submit to the existing thank-you state.
- Motion transitions: directional enter/exit variants via `AnimatePresence` custom direction, inert exiting layers, `useReducedMotion` instant-swap path, `MotionConfig reducedMotion="user"` guard.
- Focus management (step heading on success, invalid control on failure), single polite announcer, Enter-to-continue for single-line inputs.
- Shared `FormProgress` extraction used by the public shell and authenticated preview.
- Playwright coverage: progression, validation blocking, back-retains-answer, back-policy variant, reduced-motion context, mobile overflow, no-network/no-storage assertions.
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Classic layout refinements (MVP-15) beyond the no-behavior-change extraction in decision 1.
- Submission endpoint/persistence and removal of the not-collecting note (MVP-17); publishing/version creation (MVP-16).
- Conditional logic, branching, hidden questions, jump/end actions, alternate endings (MVP-20).
- Authenticated preview redesign or convergence with the public shell.
- GSAP, Three.js/WebGL, parallax, scroll choreography, autoplay, sound, custom user animation settings, or theme-editor changes.
- New form settings UI for layout/progress/back-navigation (values are read from the definition only).
- Analytics events, partial-response recovery, embeds, or API routes.

## Architecture and file plan

```text
src/features/form-renderer/
├── conversational-state.ts          # NEW: pure step machine + steps derivation
├── conversational-state.test.ts     # NEW: machine unit tests
├── public-conversational-form.tsx   # NEW: shell (RHF Controllers, Motion, focus, announcer)
├── form-progress.tsx                # NEW: shared progress (extracted from preview)
├── public-form.tsx                  # shared useForm setup + layout switch (classic extracted)
├── question-renderer-registry.tsx   # unchanged controls/wrapper (Motion never enters)
└── preview-conversational.tsx       # uses shared FormProgress; otherwise unchanged
```

Boundaries that keep the future animation layer optional: controls ← sections ← layout shells ← page. Motion is imported only by `public-conversational-form.tsx`. If Motion misbehaves on the installed React/Next versions, the fallback is CSS transitions inside the same shell file — the state machine, RHF wiring, and tests stay untouched.

## Navigation and transition model

Steps: `[welcome?] + questions`. The thank-you screen is **not** a machine step — the final Continue submits through the existing `handleSubmit` path and `PublicForm`'s submitted state renders thank-you (unchanged from MVP-13).

- `next` (validated): welcome → first question; question i → i+1; last → submit.
- `back`: previous step; welcome has none. Rejected (no-op) when `allowBackNavigation` is false or at the first step.
- Direction derives from the action (`1` forward, `-1` back) and feeds `AnimatePresence custom` for exit/enter variants. Initial mount: no enter animation (`initial={false}` on the presence root).
- Focus/announcement effects key off the machine's current step id, not animation events.
- Reduced motion: no presence layer; the same machine transitions apply instantly.

## UX and accessibility

- Continue/Back/Start are visible labeled buttons, min 44px targets, reachable by keyboard; Continue disables only while a validation attempt is in flight.
- Enter-to-continue only from single-line inputs (decision 10); all other controls keep native keyboard semantics.
- Errors remain inline text linked via `aria-describedby` with `aria-invalid` (MVP-13 pattern), now also blocking advancement; first invalid control receives focus.
- Exiting steps are `aria-hidden` + `inert` + `pointer-events-none` until unmounted (~180ms), so screen readers and keyboard users never see duplicates.
- Progress exposes `progressbar` semantics plus text (`Question X of Y`), suppressed entirely when `showProgress` is false.
- Honors live `prefers-reduced-motion` changes mid-session (hook-driven re-render, no remount).
- Theme: snapshot colors/fonts/radius only; direction is never communicated by color alone; contrast remains the MVP-11 contract's responsibility.

## Dependencies

**Add one package: `motion`** (current stable at implementation time; imports from `motion/react`). Justification: React has no enter/exit presence model; Motion's `AnimatePresence` custom-direction variants and live `useReducedMotion` hook map exactly onto decisions 6–7. It is imported only by the conversational shell and lazy-loaded (decision 8), so classic forms and the builder pay nothing. GSAP (imperative, no presence semantics) and Three.js (WebGL overkill) are rejected for this milestone; either could still be layered later inside the shell without touching controls. No other dependencies change (React Hook Form, Zod, Drizzle stack as shipped in MVP-13).

## Testing plan

### Unit tests (Vitest)

- Machine: initial step with/without welcome; next/back across bounds; direction values; back rejected when policy disabled or at first step; repeated next stops at last question (submit is the shell's job, not the machine's); steps derive stable question ids in definition order.
- Existing answer-validation, schema, theme, and builder suites unchanged and green.

### Playwright E2E (`e2e/public-forms.spec.ts` additions)

- Seeded published **conversational** form: Start → Q1 (required text) → Continue with empty answer shows inline error, stays on Q1, focus on the invalid control; fill → advance; email question invalid blocks similarly; valid advances; Back returns with the earlier answer still present; final question Continue → thank-you + not-collecting note.
- Enter-to-continue from a single-line input advances when valid.
- Seeded `allowBackNavigation: false` variant: no Back button on later steps.
- `showProgress: false` variant or assert progress text updates per step (`Question 1 of N` → `Question 2 of N`) on the main seed.
- Reduced-motion context (`reducedMotion: "reduce"`): steps swap immediately and navigation/validation still work (assert next heading visible without animation waiting).
- Mobile viewport (390px): no horizontal overflow during steps.
- No submission network request fires and no respondent answers appear in browser storage at any point.
- Regression: MVP-12 preview, MVP-13 stacked public journey, builder suites all pass unchanged.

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
pnpm build               # confirm conversational/Motion chunking in output
```

## Acceptance criteria

- Conversational published forms render welcome → one question at a time → thank-you, with answers retained in RHF across steps and Back navigation.
- Continue validates the current question (shared schema) and blocks advancement accessibly; final step submits through the existing thank-you state without any network/storage writes.
- Directional transitions animate via Motion without ever gating state, focus, or announcements; reduced-motion users get an immediate swap with identical behavior.
- Classic-layout published forms render exactly as MVP-13 (stacked), and the authenticated preview behaves as before.
- Motion is the only new dependency, imported only by the conversational shell and lazy-loaded; no GSAP/Three.js or other animation code exists in the app.
- All required checks pass or are explicitly reported as BLOCKED.

## Risks and mitigations

- **Motion/React 19 compatibility:** verify current Motion docs and the production build first; the shell isolation means a CSS-transition fallback is contained to one file.
- **Presence duplicates in the accessibility tree:** exiting layers are `aria-hidden` + `inert`; E2E asserts single visible heading per step after advancing.
- **RHF unmount semantics:** only the current step mounts its `Controller`; retention relies on RHF's default `shouldUnregister: false` — covered by an explicit Back-retains-answer E2E.
- **Bundle cost:** dynamic import keeps Motion out of classic pages; build output checked for the lazy chunk.
- **Hydration races:** shell is client-only under the existing client `PublicForm`; Submit remains hydration-gated as in MVP-13.
- **Scope creep toward logic/settings:** navigation is strictly linear; hidden-question and settings-editor work stay in MVP-20/25.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, MVP-11–13 delivery records, and the shipped renderer; verify Motion's current React API and package name via Context7.
2. Add the `motion` dependency; confirm the existing `browserstack.yml`/build setup is unaffected.
3. Implement the pure navigation machine + unit tests.
4. Refactor `PublicForm`: shared RHF setup, classic body extraction, layout switch with lazy conversational shell.
5. Implement the conversational shell: steps, Controllers, validation gating, focus/announcer, progress.
6. Add Motion presence transitions inside the shell only, with `useReducedMotion` instant-swap path and `MotionConfig` guard; extract shared `FormProgress` and update preview to use it.
7. Add Playwright conversational coverage (progression, validation, back policy, reduced motion, mobile, no-storage/no-network).
8. Update README and this delivery record; run full verification including BrowserStack when available.

## Definition of done

- Conversational published forms are fully completable step-by-step with retained answers, gated validation, accessible focus/announcements, and policy-correct Back behavior.
- Transitions are brief, directional, and purely decorative; reduced-motion respondents get an identical immediate experience.
- Classic public rendering and authenticated preview are behaviorally unchanged; no submission, logic, or settings scope is introduced.
- Motion is the only new dependency and is confined to the lazy-loaded conversational shell.
- Relevant tests pass or are accurately reported; documentation records final behavior and limitations.

## Delivery record

### Navigation machine

`src/features/form-renderer/conversational-state.ts` derives steps (welcome when enabled, then questions by stable id) and reduces `next`/`back` actions with direction tracking, clamping, and back-policy rejection — no React/DOM dependencies, unit-tested including repeated-action clamping. The thank-you screen is not a machine step: the final Continue submits through the shared RHF `handleSubmit` path and `PublicForm`'s existing submitted state renders thank-you.

### Conversational shell and Motion usage

`PublicForm` now owns one RHF instance and switches shells by layout: classic keeps the MVP-13 stacked body verbatim; conversational is lazy-loaded via `next/dynamic` (`ssr: false`, shell-sized loading placeholder) from `public-conversational-form.tsx`. The shell renders one `Controller` + `QuestionSection` per step, validates via `form.trigger(questionId)` before advancing (final step runs full submit), preserves answers across unmounts (RHF default retention — Back-retains-answer is E2E-covered), supports Enter-to-continue on single-line inputs only, manages focus (step heading on success, invalid control on failure) and a single polite announcer, and respects `allowBackNavigation` in both UI and machine.

Transitions use `motion` (`AnimatePresence` custom-direction variants, ~180ms opacity/±24px slide, sync mode, `initial={false}`), imported only by the conversational shell. Exiting steps are wrapped in a presence gate (`aria-hidden` + `inert` + pointer-transparent via `usePresence`) so duplicates never reach assistive technology or input. Reduced motion is honored two ways: `useReducedMotion()` swaps to a plain immediate step render (no presence layer), and `MotionConfig reducedMotion="user"` guards any stray transform animation. State transitions never wait for animation completion. A canonical-pattern fix was required during development: the `motion.div` must be the direct `AnimatePresence` child (presence gate inside it) or exits never complete — covered by the E2E progression tests.

### Shared progress

Progress markup/logic was extracted from the authenticated preview into `FormProgress` (`form-progress.tsx`), now used by both the public conversational shell and `PreviewConversational` (behavior unchanged; MVP-12 preview tests green).

### Files changed

- `package.json` / lockfile: added `motion` (only new dependency).
- `src/features/form-renderer/conversational-state.ts` + `.test.ts` (new): pure navigation machine.
- `src/features/form-renderer/public-conversational-form.tsx` (new): shell with RHF step validation, Motion presence, focus/announcer, Enter-to-continue.
- `src/features/form-renderer/form-progress.tsx` (new): shared progress indicator.
- `src/features/form-renderer/public-form.tsx`: shared form setup, layout switch, lazy conversational import.
- `src/features/form-renderer/question-renderer-registry.tsx`: section headings are now programmatic-focus targets (`tabIndex={-1}`).
- `src/features/form-renderer/preview-conversational.tsx`: uses shared `FormProgress`.
- `e2e/public-forms.spec.ts`: conversational journey (validation gating + focus, Enter advance, back retention, final submit), back-policy variant, reduced-motion context.
- `README.md`, this document.

### Dependencies, database, and security

One new dependency (`motion`), confined to the lazy-loaded conversational chunk; classic pages don't ship it (dynamic import). No database changes, no migrations. Answers remain in-memory in the RHF instance only — E2E asserts filled answer values never appear in browser storage; no network submission exists yet (MVP-17). Snapshot loading and validation boundaries are unchanged from MVP-13.

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS — 129 passed, 16 DB-gated skipped |
| DB-gated suite | PASS — 145 passed |
| Database sanity | PASS |
| Local Playwright | PASS — 26/26 |
| BrowserStack Automate | Full run 24/26 — conversational journeys passed; two remote flakes (workspace-switch socket-idle, forms-list menu pre-hydration click). Focused reruns PASS for both (workspace switch, lifecycle with menu-click retry): https://automate.browserstack.com/dashboard/v2/builds/a8c1b869be490ed2dd47873f5b4fbc45e1086a11 · Full run: https://automate.browserstack.com/dashboard/v2/builds/d03a111e570ae731ef46b2ef02999ff5e1efc5e3 |
| Production build | PASS (conversational shell code-split via dynamic import) |
| Visual review | Playwright screenshots (welcome, question step with progress/Back/Continue) reviewed |

### Known limitations

- Conversational rendering is public-only; the authenticated preview keeps its simple step-through (convergence is a later cleanup).
- Progress variants (`steps`/`minimal`) render as the same bar with different labels — refined visual variants can follow with the theme work.
- Welcome-step progress reads "Question 0 of N" (mirrors the preview); harmless but could be relabeled later.
- Real submission on final Continue arrives in MVP-17; until then the thank-you state carries the not-collecting note.

## Next MVP

MVP-15 refines the classic public layout on the same registry, RHF setup, and validation contract. MVP-16 adds publishing (creating the snapshots MVP-13/14 render); MVP-17 replaces the not-collecting thank-you state with real submission.

---

**End of MVP-14.**

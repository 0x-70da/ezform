# MVP-14: Conversational Form Experience & Question Transitions

## Status

Planned. This milestone builds the one-question-at-a-time respondent experience on the public renderer foundation from MVP-13. It adds deliberate, accessible transitions between questions and uses the existing question renderer registry and canonical form definition.

## Product outcome

A respondent can move through a published conversational form one question at a time, enter and revise answers, see progress, and navigate backward where allowed. Question changes provide restrained motion that communicates direction without delaying input or blocking navigation. The experience remains usable without animation, with keyboard and assistive technology, and under reduced-motion preferences.

## Product decisions

1. **Build on MVP-13's renderer.** Reuse the public form route, validated published definition, question renderer registry, answer types, and security boundary. Do not fork question rendering or validation semantics for conversational layout.
2. **Make navigation a deterministic state machine.** Track current question index/ID, in-memory answers, validation result, and transition direction/state in a focused conversational controller. Selection of the next question follows the form's linear question order; conditional logic remains MVP-20.
3. **Keep answers in memory only.** This milestone supports editing and revisiting answers during the current page session. It does not submit, persist, or recover respondent data; server submission belongs to MVP-17 and partial-response recovery to MVP-24. Never put respondent answers in MVP-10 builder recovery storage.
4. **Use motion for orientation.** Forward and backward navigation may use short horizontal/fade transitions. Transitions must not block input or require completion before another action can be taken. Use CSS-based motion with animation state that cleans up on `animationend`; provide an immediate, stable state when reduced motion is requested or animation is unavailable. Avoid adding an animation library unless implementation proves the existing stack cannot meet these requirements accessibly and reliably.
5. **Manage focus explicitly.** After a successful question change, move focus to the new question heading or primary answer control according to the renderer contract, without stealing focus during validation errors. Announce question position and title through a single polite live region; do not make the entire animated panel an assertive announcement.
6. **Keep navigation and validation clear.** Provide visible Continue and Back controls, support the documented keyboard continue action when safe, and preserve answers when moving back. A failed validation keeps the respondent on the same question, focuses the invalid control, and exposes the existing safe validation message.
7. **Respect saved appearance.** Consume the theme contract from MVP-11 through validated renderer styling. Do not add a second theme system or arbitrary CSS. Theme changes affect presentation only and do not alter question or answer semantics.
8. **Stay within conversational scope.** Welcome and thank-you screens should use the existing definition and renderer contracts where MVP-13 provides them. Do not add classic multi-question layout, logic branching, submission APIs, publishing, response persistence, analytics, or conditional endings here.

## Scope

### Included

- One-question-at-a-time conversational flow using the public renderer's validated form snapshot.
- Typed navigation state for current question, forward/back direction, transient transition phase, and in-memory answer values.
- Previous/Continue navigation with correct end-of-form behavior and policy respecting `allowBackNavigation`.
- Question-level validation using the same pure validation contract introduced by MVP-13; prevent advancement while invalid and retain the current answer.
- Accessible focus management and a single polite question-position announcement.
- Restrained forward/back transitions with reduced-motion support, cleanup on rapid navigation/unmount, and no animation dependency by default.
- Progress display consistent with `settings.showProgress` and the selected theme's progress style.
- Responsive layout, loading/error states inherited from MVP-13, and keyboard/touch operation.
- Unit tests for navigation and animation lifecycle state; component and Playwright coverage for progression, back navigation, validation, focus, announcements, reduced motion, and mobile behavior.
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Classic layout (MVP-15).
- Conditional logic, branching, jump rules, hidden-question handling, or alternate endings (MVP-20).
- Public publishing and slug lifecycle (MVP-16), submission persistence and server response creation (MVP-17), partial response storage/recovery (MVP-24), and analytics events.
- Builder previews or builder state changes; MVP-12 owns form preview and validation tooling.
- Full-page scroll choreography, parallax, autoplay, sound, decorative motion, custom animation selection, and arbitrary user-defined durations or CSS.
- New animation packages, API routes, database tables, migrations, background jobs, or workspace authorization changes.

## Current architecture and constraints

- The application remains a single Next.js App Router modular monolith.
- MVP-13 owns the public renderer foundation, published snapshot loading boundary, question renderer registry, and shared answer validation contract. MVP-14 consumes those contracts rather than adding a second registry.
- Keep question rendering independent of the builder. Conversational navigation may compose registry-provided respondent controls but must not import builder components or Zustand builder state.
- Keep navigation and animation behavior in a testable feature module under the respondent-renderer domain. Pure state transitions and validation decisions must not depend on React or DOM APIs.
- Continue to validate the public form snapshot server-side before rendering. Never expose private drafts or workspace details through public routes.
- All respondent values are untrusted input. Client validation is for timely feedback only; MVP-17 must validate every submitted answer again on the server.
- Use the MVP-11 theme enums and safe CSS mapping. Do not interpolate raw values from a form definition into CSS declarations, class names, or HTML.
- Keep answers scoped to one mounted respondent session. Do not persist them in localStorage/sessionStorage, logs, URLs, analytics metadata, or builder recovery records.
- Respect Next.js App Router and React APIs from the installed version. Keep client boundaries focused; server-load the authorized public snapshot and render client behavior only where interaction is required.

## Navigation and transition model

Suggested states:

- `ready`: current question accepts input.
- `validating`: Continue is checking the current answer.
- `transitioning-forward` / `transitioning-backward`: destination is selected and the panel animates when motion is allowed.
- `complete`: all questions are answered sufficiently to reach the thank-you surface; no submission is implied by this state.

Requirements:

- Use stable question IDs for current position; do not store array indexes as durable identity across updates.
- A successful Continue validates the current question, keeps its answer, selects the next question, and updates direction.
- Back selects the prior visible linear question and restores its answer. Hide Back when navigation is disabled or unavailable.
- At the final question, Continue moves to the existing thank-you presentation only after required-answer validation. Clearly state that final submission is a later milestone if the public renderer currently has no submission action.
- During a transition, rapid repeated navigation cannot skip questions, duplicate state updates, lose answers, or leave stale outgoing content mounted. Motion is decorative: navigation outcome must not depend on receiving an animation event.
- If reduced motion is enabled, swap immediately while retaining focus movement and the question announcement.
- If the user changes `prefers-reduced-motion` during a mounted session, respond to the updated preference without remounting the form.

## UX and accessibility

- Show one question and its description, answer control, validation message, progress (when enabled), and navigation actions.
- Keep Continue and Back visibly labeled and reachable with keyboard and touch. Disable Continue only while a real validation or navigation action is pending.
- Handle Enter to continue only for controls where Enter does not insert text or activate a choice unintentionally. Textareas and other multiline controls retain their native Enter behavior.
- On validation failure, do not transition; focus the invalid control and associate the message using the same accessible description/error pattern as MVP-13.
- On successful navigation, focus the new question heading or first meaningful control; maintain predictable tab order and visible focus.
- Announce the new position and question title once using `aria-live="polite"`. Mark decorative transition layers `aria-hidden` and ensure inactive question content is not focusable or exposed to assistive technology.
- Honor `prefers-reduced-motion: reduce` and provide an immediate transition with no layout or content loss. Avoid flashing, zooming, large movement, or animation that can cause discomfort.
- Keep contrast and visual styling aligned with MVP-11's accessible theme contract. Never communicate direction or validation through color alone.

## Dependencies

Expected: no new packages. Reuse React, CSS/Tailwind utilities, the MVP-13 question registry and validation contract, MVP-11 theme tokens, Vitest, and Playwright. Add a motion package only after documenting a concrete accessibility or lifecycle need that the existing CSS and React stack cannot satisfy; prefer the smallest solution and verify current official documentation first.

## Testing plan

### Unit tests (Vitest)

- Navigation selects the correct stable question ID in both directions and preserves in-memory answers.
- Required and type-specific validation blocks progression without changing position; valid input advances exactly once.
- Back navigation policy hides and rejects backward transitions when disabled.
- End-of-form state is distinct from successful submission and reaches the existing thank-you presentation without network writes.
- Rapid next/back actions, unmount, and animation completion/cancellation cannot skip questions, leave stale transition state, or lose answers.
- Reduced-motion preference produces an immediate transition with the same destination, focus intent, and announcement data.
- Progress counts and indicators are correct for zero, one, and multiple questions and follow `showProgress`.

### Component tests

- Continue/Back accessible names, disabled/hidden states, validation association, and keyboard behavior.
- Focus lands on the new heading/control after navigation and on the invalid control after validation failure.
- Exactly one polite announcement occurs per successful transition; decorative/outgoing panels are hidden from the accessibility tree.
- Reduced motion removes movement and duration while preserving state and focus behavior.
- Theme progress styling maps only allowlisted enum values and does not inject arbitrary CSS.

### Playwright E2E

- Complete a multi-question conversation with forward navigation, edit a prior answer, and verify values remain present.
- Attempt to continue with a missing required value and verify no question transition, visible validation, and focus on the invalid control.
- Verify previous navigation respects `allowBackNavigation` and show-progress behavior.
- Run with reduced motion emulation and verify immediate content change and working keyboard navigation.
- Exercise narrow mobile layout and touch-sized controls; check for horizontal overflow.
- Confirm leaving the flow makes no submission request in this milestone and no respondent answers appear in browser storage.
- Keep MVP-13 renderer, MVP-11 theme, authentication, and existing builder E2E suites passing.

## Required project checks

Use actual scripts defined in `package.json` and report results accurately:

| Check | Command |
| --- | --- |
| Format | `pnpm format:check` |
| TypeScript | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration | `pnpm test` and gated DB suite when safe |
| Database sanity | `pnpm db:check` |
| Local browser E2E | `pnpm test:e2e` |
| BrowserStack Automate | `pnpm test:browserstack` / requested configured BrowserStack flow |
| Production build | `pnpm build` |

No database change or new dependency is expected. If MVP-13's renderer or validation contract cannot support this flow safely, document the interface gap and resolve it at the MVP-13 boundary before adding duplicate rendering or validation logic.

## Implementation sequence

1. Read `PLAN.md`, `AGENTS.md`, MVP-11 through MVP-13, and inspect the shipped public renderer, question registry, validation contract, theme contract, and installed Next.js/React docs.
2. Define stable navigation and transition state as a pure module; add unit tests before adding animated UI.
3. Implement the one-question conversational shell using MVP-13's renderer registry and answer validation.
4. Add focus management, live announcements, Continue/Back policy, progress behavior, and final thank-you state.
5. Add reduced-motion-aware directional transitions with cleanup and rapid-action guards. Verify that CSS animation completion is never required for state correctness.
6. Connect only allowlisted theme/progress values from MVP-11; keep answer state ephemeral and out of storage.
7. Add component and Playwright tests for accessibility, validation, navigation, reduced motion, mobile behavior, and absence of submission/persistence.
8. Update README and this document with implementation choices, tests, and known limitations.
9. Run configured checks, review for answer-data leakage, public/private data exposure, unsafe style handling, and motion regressions; report actual results.

## Risks and mitigations

- **Motion harms accessibility:** Make motion brief and optional, honor live reduced-motion changes, and test the no-motion path as a first-class experience.
- **Animation lifecycle causes lost navigation:** Make the selected question state authoritative; use animation events only to clean up presentation, never to commit navigation.
- **Duplicate renderer logic:** Reuse MVP-13 registry components and answer validation; do not write per-question animation branches.
- **Validation mismatch:** Use the shared pure answer validation rules and keep server validation in MVP-17 authoritative.
- **Sensitive answer leakage:** Keep answers ephemeral, avoid logging payloads, and explicitly test no local storage or network submission occurs.
- **MVP boundary overlap:** Keep builder preview in MVP-12, public renderer foundation in MVP-13, classic rendering in MVP-15, conditional logic in MVP-20, and response persistence in MVP-17.

## Definition of done

- A respondent can move linearly through a multi-question form, move backward when permitted, and retain in-memory answers.
- Required/type validation blocks advancement accessibly and preserves current state; successful navigation focuses and announces the destination.
- Directional transitions are restrained and non-blocking, and the reduced-motion path is immediate and fully functional.
- Theme/progress styles use MVP-11's safe contract; no arbitrary CSS enters the page.
- No answer submission, persistent respondent storage, conditional branching, classic layout, or builder preview is introduced.
- Unit, component, and configured E2E checks pass or are accurately reported; documentation records final behavior and limitations.

## Delivery record

To be completed after implementation: navigation contract, transition behavior and reduced-motion details, files changed, dependency/database status, unit and E2E results, BrowserStack build, accessibility/security findings, commits, push status, and known limitations.

## Next MVP

MVP-15 covers classic multi-question form rendering. It should reuse the public renderer registry, validation, theme contract, and answer semantics established by MVP-13 and MVP-14.

---

**End of MVP-14.**

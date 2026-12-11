# MVP-11: Form Themes & Appearance Customization

## Status

Implemented on `feat/mvp-11-form-themes`. Appearance is part of the canonical form definition (v2), so MVP-10 undo/redo, autosave, revision checks, and recovery cover it automatically. Verification: format, typecheck, lint, unit tests (98 passed, 11 DB-gated skipped by default), DB-gated suite (109 passed), database check, local Playwright (20/20), production build — all PASS. BrowserStack Automate: 19/20 on the full run (the single failure was a remote "Socket idle" infrastructure timeout in the pre-existing dashboard theme-toggle test; a focused remote rerun of that case passed, and it passes locally); the new appearance journey passed remotely. No new packages were added. One forward-only SQL migration updates the `draft_definition` column default to the canonical v2 document; existing rows are not rewritten and migrate in memory on read. Context7 and BrowserStack MCP servers were not exposed in the implementation environment, so current official docs were consulted directly and BrowserStack was driven through the project's installed SDK with credentials supplied via a private prompt (never written to the repo).

## Product outcome

An authorized editor can choose a built-in visual preset and adjust supported colors and visual options for a form. The builder gives clear, accessible feedback about the selected style and contrast. Changes are saved through the existing autosave flow and remain associated with the form definition. The settings will be ready for MVP-12 preview and the later respondent renderer.

## Product decisions

1. **Keep the form definition canonical.** Continue to store theme settings in `FormDefinition.theme`; do not add a separate theme table or client-only source of truth. Theme edits are ordinary document edits and must participate in undo/redo, autosave, conflict handling, and local recovery.
2. **Version the definition when expanding the strict theme object.** The current v1 theme has a preset and three colors. Add a v1-to-v2 in-memory migration that supplies documented defaults for newly introduced properties, then validate the migrated document with a strict v2 schema. Preserve unknown-version rejection and the existing schema migration boundary. Do not edit historical migrations or discard stored form data.
3. **Support a focused set of appearance controls.** Include built-in presets (`light`, `dark`, `minimal`, `modern`, `professional`), primary/secondary/background/text colors, a constrained font choice, a small type scale, button style, corner radius, input style, and progress indicator style. Selecting a preset applies its complete baseline; later edits switch the preset marker to `custom` while preserving the chosen values. Preset definitions live in a typed shared module, not scattered across components.
4. **Keep values safe and finite.** Store colors as validated `#RRGGBB` values. Fonts, type scale, button, radius, input, and progress styles are enums with explicit allowlists. Do not accept CSS strings, URLs, class names, arbitrary fonts, image URLs, or user-supplied markup.
5. **Protect text contrast.** Add a pure contrast utility for relevant theme foreground/background pairs. Show the ratio and accessible warning beside color controls. Prevent a theme from being marked ready when ordinary text contrast is below WCAG AA 4.5:1; enforce this in the shared definition validation so browser requests cannot bypass it. Include a clear correction path and ensure every preset passes. Non-text accents should be checked against the documented 3:1 target where they convey control state.
6. **Keep the builder as the editing surface.** Add a focused Appearance panel using existing UI components and tokens. It may show small swatches and control samples so the editor can see the chosen palette and typography. Do not build a respondent form preview, public renderer, image upload pipeline, brand asset manager, or publishing UI in this MVP; those belong to later milestones.
7. **Reuse existing persistence and authorization.** Continue to save through `saveBuilderDefinitionAction` and `saveFormDefinition`. Do not add a theme endpoint, save action, database table, or change workspace authorization. VIEWER remains read-only.

## Scope

### Included

- V2 form-definition theme contract, strict Zod validation, and tested v1-to-v2 migration defaults.
- Typed preset registry with the five product presets and a custom state.
- Accessible controls for supported colors, font family, type scale, button style, corner radius, input style, and progress style.
- A small in-builder theme sample using the selected settings, without rendering a full form or answer controls.
- Pure color contrast calculation and inline accessible feedback, with server-side schema enforcement for minimum text contrast.
- Theme mutations through the current builder store so selection, undo/redo, autosave, revision, conflict, and recovery behavior remains consistent.
- Responsive appearance controls, loading/disabled states, safe validation messages, and read-only viewer behavior.
- Unit tests for migration, presets, theme mutations, color parsing/contrast, and invalid values; UI and Playwright coverage for selection, customization, persistence, keyboard access, contrast errors, and viewer permissions.
- README and this delivery record updated after implementation.

### Explicitly out of scope

- Full form preview or respondent rendering (MVP-12 and later), including animated question-to-question transitions (planned separately in MVP-14).
- Publishing or immutable published versions.
- Logos, background images, uploads, remote image URLs, custom font uploads, custom CSS, arbitrary style injection, or workspace brand asset management.
- Workspace-wide theme libraries, theme sharing, import/export, template marketplace, or premium feature gating.
- New theme database tables/columns, APIs, persistence services, or authorization rules.
- Changes to question behavior, conditional logic, response data, or unrelated dashboard theming.

## Current architecture and constraints

- The app remains one Next.js App Router modular monolith.
- `src/lib/form-definition/` owns the isomorphic Zod contract, default definition, migrations, theme presets, color utilities, and pure immutable theme mutations. It must not import React, browser storage, database code, or server-only modules.
- `migrateFormDefinition` currently accepts only the current version. Extend it with an explicit v1-to-v2 path; keep migration deterministic, lossless for existing supported properties, and validated after migration.
- `src/features/form-builder/builder-store.ts` owns scoped definition/history/save state. Appearance changes must use its document dispatch path and be captured as meaningful undoable edits. Preset application should be one history step; rapid edits to the same color/control may group using the existing history semantics.
- `src/features/form-builder/components/form-builder.tsx` owns builder composition, permissions, and autosave integration. Keep appearance controls in a focused component under `components/` instead of expanding the builder shell.
- Existing save actions and service remain the only persistence boundary. Preserve session and workspace checks, definition validation, compare-and-increment revision semantics, conflict behavior, and safe error mapping.
- Keep question IDs, option IDs, form lifecycle, and workspace boundaries unchanged. No server request may trust client-provided workspace or user identity.
- Preserve MVP-10's recovery contract. Recovery continues to contain only the latest valid canonical definition, scoped by user/form, bounded and expired. V1 recovered definitions must migrate before they are offered; malformed or unsupported definitions must be discarded safely.
- Do not use `dangerouslySetInnerHTML`, custom CSS strings, unsafe dynamic class names, or unvalidated CSS variables from persisted data.

## Theme contract proposal

The v2 `theme` object should stay compact and serializable. Suggested fields:

- `preset`: `light | dark | minimal | modern | professional | custom`.
- `primaryColor`, `secondaryColor`, `backgroundColor`, `textColor`: validated hex colors.
- `fontFamily`: finite enum of system-safe stacks (for example `system`, `serif`, `sans`, `mono`); no external font fetching.
- `fontScale`: finite enum such as `compact | standard | large`.
- `buttonStyle`: finite enum such as `solid | outline | pill`.
- `borderRadius`: finite enum such as `none | small | medium | large`.
- `inputStyle`: finite enum such as `underline | outline | filled`.
- `progressStyle`: finite enum such as `bar | steps | minimal`.

Finalize names and defaults against the installed component conventions during implementation, but keep the choices finite and schema-backed. Presets should map to complete theme objects and be tested for schema validity and contrast. Applying a preset overwrites all theme settings as one explicit action; direct edits mark the theme `custom`. Existing v1 fields retain their current values during migration and newly added fields receive documented neutral defaults.

## UX and accessibility

- Provide an Appearance section with a heading, concise help text, preset choices, and clearly grouped color and style controls.
- Use existing shadcn/Base UI primitives already installed; use native color inputs where the installed accessible primitives do not offer a better supported control. Every control has a persistent visible label and keyboard focus styling.
- Preset selection is operable by keyboard and announces the selected preset. Do not use color swatches as the only accessible name; include preset names and visible selected state.
- Show a small sample of heading text, body text, button, input outline, and progress treatment using the selected values. Keep sample content static and label it as a theme sample; it must not accept answers or imply the form is previewable/submittable.
- Pair every contrast warning with text and a direct way to change the relevant color. Do not rely on color alone. State the measured ratio and required threshold in plain language.
- Preserve visible dirty/saving/saved/error/conflict states supplied by MVP-10. No duplicate save-status live region.
- Do not intercept text-editing shortcuts in controls. Keep the builder usable at narrow viewport sizes and maintain the viewer's read-only affordance.

## Validation and persistence

- Validate enum fields, hex color syntax, and the complete theme through the canonical Zod schema.
- Calculate contrast from parsed RGB channels using a pure tested helper. Use WCAG relative luminance and contrast ratio formula; cover black, white, exact thresholds, and malformed values.
- The current `saveBuilderDefinitionAction` must reject invalid or insufficient-contrast definitions even if a request bypasses the browser controls.
- Keep all appearance edits in the existing form definition and save queue. A conflict pauses theme autosave without dropping edits; recovery restores the complete theme after migration and explicit user choice.
- Do not introduce environment variables, secrets, database changes, migrations at the SQL layer, or new server dependencies.

## Dependencies

Expected: no new packages. Reuse TypeScript, Zod, existing shadcn/Base UI components, Zustand builder store, Vitest, and Playwright. A pure contrast utility is small enough to implement and test in the existing shared definition package. Do not add a color-picker dependency, CSS-in-JS library, font service, image service, or design system package for this scope.

## Testing plan

### Unit tests (Vitest)

- V1 documents migrate to v2 with existing theme values preserved and new values defaulted; migration is deterministic and does not mutate input.
- Unknown schema versions, malformed theme fields, unsupported enum values, invalid hex values, and over-limit definitions fail safely.
- All five presets and the custom theme pass the schema and documented contrast checks.
- Applying a preset replaces the theme atomically; editing a setting preserves unrelated definition data and marks the preset custom.
- Contrast math covers canonical examples (black/white 21:1), threshold boundaries, case-insensitive hex, and invalid input.
- Theme updates are immutable, undoable, redoable, grouped as specified, and preserve the rest of the form definition.
- Recovery migration accepts valid v1 data and validates v2 data while rejecting expired, malformed, unsupported, or wrong-user/form records.

### UI and Playwright E2E

- Choose each preset and verify selected affordance and representative sample styles.
- Change color, font, type scale, button, radius, input, and progress styles; wait for autosave, reload, and confirm persisted values.
- Verify selecting a preset is one undo step and individual appearance edits can be undone/redone with existing controls and shortcuts.
- Enter a low-contrast pair and confirm a readable measured warning, save prevention, and keyboard-accessible correction path. Verify a direct invalid save is rejected at the shared action/service boundary.
- Restore a recoverable v1 draft and confirm migration before the explicit restore choice; verify no auto-application and no loss of theme values.
- Verify VIEWER cannot edit, autosave, write recovery, or invoke theme mutations.
- Exercise narrow viewport layout, visible focus, labels, and keyboard-only preset/control navigation.
- Keep existing auth, dashboard, forms lifecycle, question configuration, autosave/recovery/conflict, and local/browser-stack E2E coverage passing.

## Required project checks

Use the actual scripts in `package.json` and report results accurately:

| Check | Command |
| --- | --- |
| Format | `pnpm format:check` |
| TypeScript | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration | `pnpm test` and `RUN_DB_INTEGRATION_TESTS=1 pnpm test` when safe |
| Database sanity | `pnpm db:check` |
| Local browser E2E | `pnpm test:e2e` |
| BrowserStack Automate | `pnpm test:browserstack` / requested configured BrowserStack flow |
| Production build | `pnpm build` |

No SQL migration is expected. The definition schema migration is required and must be covered by tests. If the current persistence boundary cannot safely read and save migrated definitions, document the exact contract issue before expanding scope.

## Implementation sequence

1. Re-read `PLAN.md`, `AGENTS.md`, this plan, MVP-07 through MVP-10; inspect current branch/status, definition migration, builder store, save boundary, recovery behavior, UI primitives, and scripts.
2. Verify installed Next.js, Zod, Zustand, and UI APIs against current official docs or Context7 if available. Confirm that no additional package is needed.
3. Finalize the compact v2 theme enums/defaults and v1 migration behavior before changing the contract.
4. Add tests for v1 migration, strict theme validation, presets, contrast math, and immutable mutations.
5. Implement shared preset constants, theme contract, migration, contrast validation, and mutation helpers.
6. Add a focused accessible Appearance editor and static theme sample, connected to the existing scoped store and save/recovery flow.
7. Add UI and Playwright coverage for presets, custom settings, undo/redo, autosave, recovery, contrast failures, and VIEWER behavior.
8. Update README and this delivery record with final decisions, schema version behavior, dependencies, and known limitations.
9. Run all configured checks, inspect the final diff for unsafe style injection or unintended data changes, and report any remaining failure accurately.

## Risks and mitigations

- **Definition compatibility:** Strict v2 theme fields would otherwise make stored v1 definitions unreadable. Add a tested v1-to-v2 migration and preserve current values.
- **Autosave/history integration:** Component-local theme state could bypass dirty tracking. Route every edit through the canonical builder store and test revision persistence.
- **Contrast complexity:** Multiple foreground/background combinations can be confusing. Document exactly which pairs are enforced and surface ratios beside controls.
- **Unsafe styling:** Persisted arbitrary CSS can create injection and layout risks. Use strict enums/hex values and a typed preset map; never interpolate arbitrary CSS text.
- **Preset ambiguity:** Applying a preset can overwrite custom values. Label the action clearly, make it a single undoable edit, and test undo restores all previous settings.
- **MVP-12 overlap:** A full form preview would expand scope. Limit the sample to static representative visual tokens and defer form completion behavior.

## Definition of done

- Editors can select all five named presets and customize each supported v2 appearance property.
- The builder sample reflects the selected appearance without becoming a form preview or respondent renderer.
- Invalid colors, enums, or text contrast are rejected by the canonical server-side definition validation.
- V1 definitions and v1 recovery records migrate predictably without losing existing values; unsupported versions still fail safely.
- Theme changes participate in MVP-10 undo/redo, autosave, revision conflict handling, recovery, and viewer restrictions.
- No arbitrary CSS, remote fonts, image upload, publishing, renderer, or new database schema is introduced.
- Relevant tests and configured verification checks pass or are accurately reported; README and this plan contain the final delivery record.

## Delivery record

### Final theme contract (v2)

`CURRENT_SCHEMA_VERSION` is now 2. The v2 `theme` object is strict and contains: `preset` (`light | dark | minimal | modern | professional | custom`), `primaryColor`, `secondaryColor`, `backgroundColor`, `textColor` (all `#RRGGBB`), `fontFamily` (`system | serif | sans | mono`), `fontScale` (`compact | standard | large`), `buttonStyle` (`solid | outline | pill`), `borderRadius` (`none | small | medium | large`), `inputStyle` (`underline | outline | filled`), and `progressStyle` (`bar | steps | minimal`). No arbitrary CSS, URLs, class names, or external fonts are accepted.

V1 documents migrate in memory in `migrateFormDefinition`: existing colors are preserved, preset `default` becomes `light`, any other unknown preset string becomes `custom`, recognized preset names carry over, and new fields default to the light preset's values (secondary `#0d9488`, `system`, `standard`, `solid`, `medium`, `outline`, `bar`). Unsupported versions still fail safely. Builder recovery records use the same migration on parse, so v1 local drafts are offered as migrated v2 drafts instead of being discarded.

### Presets and contrast

Preset definitions live in `src/lib/form-definition/theme.ts` (`themePresetDefinitions`). Contrast is computed with the WCAG relative-luminance formula (`calculateContrastRatio`, `getThemeContrastIssues`). The schema enforces text-on-background ≥ 4.5:1 and primary/secondary-on-background ≥ 3:1. During color editing, a contrast-only failure is kept as a visible invalid draft (mirroring MVP-09 config drafts): the editor shows measured ratios and a correction alert, autosave and recovery writes pause, and the status line reads "Fix theme contrast before saving". The server-side schema still rejects such definitions, so bypassing the UI cannot persist an inaccessible theme. Malformed colors/enums still throw immediately in mutations.

### Database

One forward migration (`20261211151634_classy_roland_deschain`) changes only the `forms.draft_definition` column default to the canonical v2 document. No rows are rewritten; stored v1 documents migrate on read. The migration was applied to the local development database. It exists because the Drizzle schema default (the canonical empty definition) changed; no tables, columns, or indexes were added.

### Files changed

- `src/lib/form-definition/theme.ts` (new): preset registry, WCAG contrast helpers, `getThemeContrastIssues`.
- `src/lib/form-definition/theme.test.ts` (new): preset/schema/contrast/mutation tests.
- `src/lib/form-definition/constants.ts`: schema version 2, canonical definition uses the light preset.
- `src/lib/form-definition/schema.ts`: strict v2 theme schema with contrast refinement.
- `src/lib/form-definition/migrate.ts`: tested v1→v2 migration.
- `src/lib/form-definition/mutations.ts`: `updateTheme` (contrast-tolerant draft handling) and `applyThemePreset` (one-step preset replacement).
- `src/lib/form-definition/question-registry.ts`: `themePresetV2Values` enum source.
- `src/lib/form-definition/schema.test.ts`, `src/server/modules/forms/forms.service.integration.test.ts`: updated for v2 (unsupported-version cases now use 3/99; stored-definition assertion migrates like the service read path).
- `src/features/form-builder/builder-state.ts`: `updateTheme` / `applyPreset` actions.
- `src/features/form-builder/components/appearance-editor.tsx` (new): accessible Appearance panel with presets, color inputs with per-pair contrast readouts, enum selects, and a static non-interactive theme sample. No full form preview.
- `src/features/form-builder/components/form-builder.tsx`: renders the Appearance panel; invalid theme contrast blocks the autosave coordinator and recovery writes.
- `src/features/form-builder/recovery.ts`: parses recovered definitions through `migrateFormDefinition`.
- `src/features/form-builder/builder-state.test.ts`, `recovery.test.ts`: theme action and v1-recovery migration tests.
- `e2e/forms.spec.ts`: new appearance journey (preset apply, undo/redo as single steps, reload persistence, custom marker, low-contrast block and correction).
- `README.md`: documents the v2 definition and Appearance panel.
- `drizzle/20261211151634_classy_roland_deschain/`: tracked default-only migration.

### Dependencies and security

No new packages. Theme values are validated hex colors and finite enums end-to-end (builder → Server Action → `saveFormDefinition` → strict Zod schema with contrast refinement). Sample styles use only allowlisted enum mappings and validated colors; no `dangerouslySetInnerHTML`, arbitrary CSS strings, or remote assets. Authorization, revision checks, and workspace scoping are unchanged; VIEWERs get a disabled, read-only Appearance panel.

### Verification

| Check | Result |
| --- | --- |
| Format | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Unit tests | PASS — 98 passed, 11 DB-gated skipped |
| DB-gated suite | PASS — 109 passed |
| Database sanity | PASS |
| Local Playwright | PASS — 20/20 |
| BrowserStack Automate | 19/20 — appearance journey passed; one pre-existing dashboard theme-toggle case hit a remote socket-idle timeout (focused remote rerun passed: https://automate.browserstack.com/dashboard/v2/builds/deb06e78e969764dd03dbef7f730417dddb5f3bf) |
| Production build | PASS |

BrowserStack build: https://automate.browserstack.com/dashboard/v2/builds/580c31b6edf62dae634154c72b6a9b494e25def2

### Known limitations

- Theme edits are covered by MVP-10 history/autosave/recovery, but a low-contrast draft is not written to browser recovery (only schema-valid definitions are), so reloading with an invalid theme loses that draft; the alert states autosave is paused.
- The theme sample is a static token preview, not a form preview (MVP-12) or respondent rendering (MVP-13+).
- Legacy v1 forms stored with colors that fail v2 contrast rules cannot be parsed into v2 and surface the existing "structure could not be validated" builder state rather than silently rewriting their stored definition.

## Next MVP

MVP-12 covers form preview and validation. It should consume the canonical v2 definition and theme presets established here while keeping preview rendering independent of builder state and preserving respondent-safe validation semantics. Animated question transitions are a separate respondent-experience concern planned in MVP-14, after the public renderer foundation in MVP-13.

---

**End of MVP-11.**

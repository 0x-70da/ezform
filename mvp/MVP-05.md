# MVP-05: Dashboard UI & Application Shell

## Status

Planning document. This file defines the scope and acceptance criteria for MVP-05; it does not authorize implementation by itself.

## Objective

Establish the authenticated application shell and the semantic design system that every later dashboard feature plugs into. After MVP-05, a signed-in user lands in a coherent, responsive, themeable dashboard: persistent navigation, an active-workspace slot, a workspace switcher, a user menu, and a real dashboard home built only from data that already exists.

MVP-05 is the last Foundation MVP. It must make the shell stable and extensible without implementing Forms, the Builder, Responses, Analytics, or any other Core Forms feature. Later MVPs add pages to the shell; they must not have to rebuild it.

## Mandatory context

Read before implementing:

1. `PLAN.md`, especially §2 (priorities), §3 (roles), §5 (workspaces), §23 (architecture), §30 (UI/UX), §31 (testing), and §33 (roadmap).
2. `AGENTS.md`, especially frontend, security, testing, and verification standards.
3. `mvp/MVP-03.md` (authentication, account settings, route protection).
4. `mvp/MVP-04.md` (workspace service, roles, active-workspace cookie, authorization).
5. The Next.js documentation shipped with the installed version (`node_modules/next/dist/docs/`): layouts, route groups, `instant`, `cacheComponents`, and `partialPrefetching`. This repository runs Next.js 16.5 with `cacheComponents: true` and `partialPrefetching: true`; do not rely on older Next.js conventions.

## Current baseline (verified)

- Authentication and account settings exist (`/login`, `/register`, `/account`, session helpers).
- Workspace management exists (`/workspaces`, `/workspaces/[workspaceId]`) with server-authorized services and role policy.
- No `(dashboard)` route group exists. Authenticated pages render their own full-page `<main>` and headers.
- No shadcn/ui installation, no `components/ui`, no `cn` utility, and no theme system.
- Dark mode is declared in `globals.css` but does not work: `body` hardcodes `#f7f8f5` and pages hardcode a slate palette.
- The active workspace is stored in the `formflow_active_workspace` cookie, but the cookie name and selection logic are duplicated between the workspace pages and actions.
- Login and registration default to `/account`; there is no `/dashboard`.
- Existing E2E tests assert current URLs and `role="status"` behavior. They are part of the regression surface.

## Product decisions

1. **`(dashboard)` is a route group, not a URL segment.** Authenticated pages move under `src/app/(dashboard)/` and keep their current public URLs. `/dashboard` is added as the canonical authenticated home.
2. **`/dashboard` becomes the default post-authentication destination.** Login and registration default to `/dashboard`. Invitation callbacks keep priority; email verification behavior stays unchanged.
3. **The active workspace is a navigation preference, never authorization.** MVP-04's cookie remains. One shared constant owns its name, and one server-side resolver validates it against current membership on every request. A stale, forged, or missing cookie falls back to the first authorized membership and never grants access.
4. **Provisioning stays idempotent but leaves the hot path.** The shell must not run `ensureDefaultWorkspace` on every dashboard request. The resolver performs a read-only membership lookup and calls the existing idempotent provisioning only when the user has no memberships. MVP-04's guarantee (every authenticated user gets a workspace) is preserved.
5. **The shell is data-driven.** Navigation comes from one registry that contains only routes that actually exist. No dead links and no permanently disabled nav clutter. Forms, Responses, and Analytics entries are added by their own MVPs.
6. **The dashboard home shows only real data.** MVP-05 renders workspace identity, role, member count, pending-invitation count for administrators, and actionable next steps. It does not fabricate form/response metrics, activity feeds, or charts. PLAN §30 dashboard metrics are deferred until the data exists.
7. **shadcn/ui is adopted now as the single UI system.** PLAN §23 and MVP-03 already require it; MVP-05 is the correct installation point. Do not introduce a second component system and do not rewrite the auth pages wholesale.
8. **Light, dark, and system themes are supported with `next-themes`** using the class strategy. System is the default. The existing emerald brand becomes the `--primary` token.
9. **The sidebar is responsive and its collapsed state is server-readable.** Desktop gets a persistent, collapsible sidebar; small screens get a modal drawer. Collapse state is stored in a cookie so the first render matches the client.
10. **No database migration is expected.** If implementation discovers a genuine schema need, stop and justify it; do not add speculative tables or columns.

## Scope

### Included

- shadcn/ui foundation for Tailwind CSS v4: `components.json`, `cn` utility, semantic CSS variables, light/dark token sets, and the primitives the shell needs.
- A single design-token layer that replaces the hardcoded page palette in all shelled pages.
- A `(dashboard)` route group with a persistent, responsive application shell: sidebar, top bar, content region, skip link, and shell-level loading/error states.
- Server-resolved active-workspace context shared by the shell and dashboard pages, with a single cookie constant and a pure selection function.
- Workspace switcher, user menu, theme toggle, and a navigation registry.
- A real `/dashboard` page using workspace/membership data already in the database.
- Migration of `/workspaces`, `/workspaces/[workspaceId]`, and `/account` into the shell without changing URLs or authorization behavior.
- Post-login/registration destination change to `/dashboard`, with invitation callbacks preserved.
- Focused unit, integration (where the test database is available), and Playwright coverage, including updates to existing E2E expectations.
- Documentation updates for the shell, design system, and route structure.

### Excluded

- Forms CRUD, form lists, form counts, templates, builder, preview, publishing, responses, exports, analytics, notifications, search, and command palette.
- Any fabricated dashboard metrics, mock activity, or placeholder production data.
- Billing, subscriptions, platform administration, SSO, and audit history.
- A visual redesign of the authentication pages beyond token alignment where they are touched.
- Multi-tab real-time synchronization of the active workspace.
- Internationalization, RTL, custom fonts, and user-uploaded branding.
- Middleware-based auth. Route protection remains server-side in layouts/pages/actions as established.
- Enabling Better Auth user deletion or changing account-deletion policy.

## Roles and UI visibility

Workspace authorization is unchanged from MVP-04 and remains enforced server-side. The shell only decides what to surface.

| Shell element | OWNER | ADMIN | EDITOR | VIEWER |
|---|---:|---:|---:|---:|
| Access `/dashboard`, shell, navigation | Yes | Yes | Yes | Yes |
| See active workspace name and own role | Yes | Yes | Yes | Yes |
| Switch among own memberships | Yes | Yes | Yes | Yes |
| Open workspace management page | Yes | Yes | Yes | Yes |
| Dashboard "Invite members" quick action | Yes | Yes | No | No |
| Dashboard pending-invitation count | Yes | Yes | No | No |
| Dashboard owner-only actions (rename/transfer/delete links) | Yes | No | No | No |
| Create another workspace | Yes | No | No | No |
| Account settings and sign out | Yes | Yes | Yes | Yes |

Rules:

- Hidden or disabled controls are not authorization. Every action still calls the MVP-04 service, which revalidates membership and role.
- The role badge in the shell is display only; it must never be used to decide server access.
- If a user's role changes while a page is open, the next server request reflects the new role.

## Architecture

### Route and file layout

```text
src/
├── app/
│   ├── (auth)/                      # unchanged URLs, unchanged behavior
│   ├── (dashboard)/
│   │   ├── layout.tsx               # session + workspace context + AppShell
│   │   ├── loading.tsx              # shell-level skeleton
│   │   ├── error.tsx                # client error boundary with retry
│   │   ├── dashboard/
│   │   │   ├── page.tsx             # dashboard home
│   │   │   └── loading.tsx
│   │   ├── account/page.tsx         # moved, URL unchanged
│   │   └── workspaces/
│   │       ├── page.tsx             # moved, URL unchanged
│   │       ├── actions.ts           # moved, imports updated
│   │       └── [workspaceId]/page.tsx
│   ├── invitations/accept/page.tsx  # stays outside the shell
│   └── page.tsx                     # public marketing home
├── components/
│   ├── ui/                          # shadcn primitives only
│   ├── shell/
│   │   ├── app-shell.tsx
│   │   ├── app-sidebar.tsx
│   │   ├── app-topbar.tsx
│   │   ├── nav-items.ts             # single navigation registry
│   │   ├── nav-link.tsx
│   │   ├── workspace-switcher.tsx
│   │   ├── user-menu.tsx
│   │   ├── theme-toggle.tsx
│   │   └── mobile-nav.tsx
│   ├── theme-provider.tsx
│   └── auth/                        # existing auth components
├── features/
│   └── dashboard/
│       ├── components/
│       │   ├── welcome-header.tsx
│       │   ├── workspace-overview.tsx
│       │   └── getting-started.tsx
│       └── dashboard-access.ts       # pure role/visibility helpers
├── lib/
│   └── utils.ts                     # cn()
└── server/
    └── modules/
        └── workspaces/
            ├── workspace-context.ts # cookie + resolver + pure picker
            ├── workspace-cookie.ts  # shared cookie name/options
            ├── workspace-policy.ts  # existing
            └── workspace.service.ts # extend, do not fork
```

Notes:

- Do not create every file preemptively. Create only files with a real responsibility.
- `(dashboard)` must not appear in any URL.
- `invitations/accept` remains outside the shell because it is reachable while signed out.
- Keep server-only code under `src/server/`; shell client components receive plain serializable props only.
- Update the import of workspace actions in `invitations/accept/page.tsx` when `actions.ts` moves.

### Shell composition

Server layout responsibilities:

1. Resolve the session server-side and redirect unauthenticated visitors to `/login`.
2. Resolve the active workspace context.
3. Render `AppShell` with the minimum serializable data: user `{ name, email, image }`, memberships `{ id, name, slug, role }`, and the active workspace id.
4. Render page children inside the shell's single `<main id="main-content">`.

Client component responsibilities:

- Sidebar collapse/drawer state and `usePathname`-based active navigation.
- Workspace switcher and user menu interactions.
- Theme toggle.
- No client-side data fetching for shell data.

Required structure:

- A skip link as the first focusable element, targeting `#main-content`.
- `<nav aria-label="Primary">` for primary navigation.
- Exactly one `<main>` per rendered page.
- A persistent top bar with the current page context, workspace switcher, theme toggle, and user menu.
- Shell-level `loading.tsx` and `error.tsx` that preserve the shell frame; the error boundary is a Client Component and offers a retry action.

### Navigation registry

```ts
type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  match: "exact" | "prefix";
};
```

MVP-05 registers only:

- `Dashboard` → `/dashboard` (exact)
- `Workspaces` → `/workspaces` (prefix)
- `Account` → `/account` (exact)

Active matching must treat `/workspaces/[id]` as part of Workspaces and must not mark Dashboard active on `/dashboard/anything` unless such a route exists. Add a pure matcher and unit-test it.

### Active workspace context

Ownership of the cookie name moves to one module. Both the existing actions and the new resolver import it; no string literal duplication.

```ts
export const ACTIVE_WORKSPACE_COOKIE = "formflow_active_workspace";

export function pickActiveWorkspace<T extends { id: string }>(
  memberships: readonly T[],
  cookieValue: string | undefined,
): T | undefined;

export async function getWorkspaceContext(userId: string): Promise<{
  memberships: WorkspaceSummary[];
  active: WorkspaceSummary;
}>;
```

Behavior:

1. Read memberships with a read-only query. Do not provision on this path.
2. If memberships are empty, call `ensureDefaultWorkspace(userId)` once and re-read. If still empty, fail safely with a controlled error — never render a shell with no tenant.
3. Choose the cookie value if it matches a membership id; otherwise choose the first membership deterministically (stable ordering, for example by name then id).
4. Memoize the context per request with React `cache()` so the shell and page do not duplicate queries.
5. The resolver never returns a workspace outside the user's memberships.

`listUserWorkspaces` must keep its current externally observable behavior for existing callers. Refactor it internally into a read-only membership query plus the existing conditional provisioning, or add a separate read-only function used by the resolver. Do not weaken MVP-04's onboarding guarantee or its tests.

### Workspace switching

- Add a shell-specific server action that validates a UUID, calls the existing `setActiveWorkspace` service (which revalidates membership), writes the cookie with the existing secure options, revalidates the affected layout, and redirects to `/dashboard`.
- Keep the existing `selectWorkspaceAction` behavior for workspace management flows so current tests and URLs remain valid.
- A switch to a workspace the user does not belong to must fail without disclosing whether that workspace exists.
- The switcher lists only current memberships and marks the active one with `aria-current`.
- Owners see a "Create workspace" entry that links to the existing creation flow; do not duplicate creation logic in the shell.

### Dashboard data

Add a lightweight read model rather than reusing the heavy member/invitation page query:

```ts
export type WorkspaceOverview = {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  memberCount: number;
  pendingInvitationCount: number | null; // null when the role may not see invitations
  createdAt: Date;
};

export async function getWorkspaceOverview(
  userId: string,
  workspaceId: string,
): Promise<WorkspaceOverview>;
```

- Authorize with the existing workspace authorization rules; reuse the private helper rather than duplicating policy.
- Use aggregate counts; the existing indexes on `workspace_members.workspace_id` and `workspace_invitations.workspace_id` support them.
- Pending invitations are counted only for `OWNER` and `ADMIN`; other roles receive `null`, not zero.
- No schema or migration change.

### Design system

Install the current shadcn/ui CLI-compatible setup for the installed Tailwind CSS v4 and React 19 versions:

- Dependencies: `shadcn`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`, `next-themes`. Radix packages are added by the CLI per primitive. `lucide-react` is already installed.
- `components.json`: React Server Components enabled, TypeScript, CSS variables, aliases `@/components`, `@/components/ui`, `@/lib/utils`, `@/lib`, `@/hooks`, icon library `lucide`.
- Tailwind v4 uses CSS-first configuration. Do not add a `tailwind.config.ts`.
- Extend `src/app/globals.css` with the full semantic token set: background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, chart slots, sidebar tokens, and radius. Add the class-based dark variant.
- Preserve the current brand: light background `#f7f8f5`, dark slate foreground, emerald primary. Do not adopt a generic blue theme.
- Add `next-themes` with `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`, and `suppressHydrationWarning` on `<html>`.
- The theme toggle offers Light / Dark / System and must not flash the wrong theme on first paint.
- Shell code uses semantic utilities (`bg-background`, `text-foreground`, `bg-sidebar`, `border-border`), not hardcoded hex values.
- Existing authenticated pages moving into the shell drop their own `min-h-screen`/`<main>` wrapper and inherit shell spacing. Their inner forms may keep their current structure in this MVP.
- If the shadcn CLI rewrites unrelated CSS or generates a conflicting palette, review the diff and keep one token system.

Primitives expected for the shell (add only what is used): button, dropdown-menu, avatar, badge, card, separator, skeleton, sheet, sidebar, tooltip, input, label.

## User journeys and acceptance criteria

### 1. Entering the authenticated app

1. An unauthenticated request to any `(dashboard)` route redirects to `/login`.
2. A successful login or registration lands on `/dashboard` unless a valid invitation callback takes priority.
3. `/dashboard` shows the shell immediately, with a skeleton for dynamic regions rather than a blank page.
4. The public `/` page remains public and offers a clear "Open dashboard" action to signed-in visitors.
5. Signing out from the shell ends the session and returns to `/`.

### 2. Shell identity and navigation

1. The sidebar shows only implemented destinations; every href resolves successfully.
2. The active destination is marked with `aria-current="page"` and a visible active style.
3. The top bar shows the active workspace name, the user's name, and an avatar fallback using the user's initial.
4. The user menu offers Account settings, Workspaces, and Sign out.
5. The shell persists across client-side navigation: sidebar state and expanded menus are not reset by a page change.
6. Unknown routes inside the dashboard show a shell-consistent not-found state.
7. A page error shows the shell-level error boundary with a retry action and no stack trace.

### 3. Active workspace and switching

1. On first entry, the active workspace is the cookie value when it is a current membership; otherwise the first authorized membership.
2. A stale cookie pointing to a deleted workspace or removed membership does not error and does not leak data; it falls back to an authorized membership.
3. A forged workspace id never grants access, even if it is submitted directly to the switch action.
4. Switching updates the cookie, refreshes shell and dashboard data, and lands on `/dashboard`.
5. Only the user's memberships appear in the switcher; the active one is marked.
6. A user with no membership receives the MVP-04 default workspace exactly once, without duplicate workspaces under repeated requests.
7. When memberships already exist, no provisioning write occurs on the request path.

### 4. Dashboard home

1. The page greets the user by name and names the active workspace.
2. It shows the user's role in that workspace.
3. It shows the member count and, for owners/admins, the pending-invitation count.
4. It offers role-appropriate actions: open workspace management for everyone; invite members for owners/admins; owner-only actions link to the existing workspace settings rather than duplicating them.
5. It offers Account settings.
6. Forms are represented by an explicit, honest empty state describing that form creation arrives in the next MVP. No fake numbers, charts, or recent-activity rows.
7. The layout works from 360 px to 1440 px without horizontal scrolling.

### 5. Responsive behavior

1. Desktop: persistent sidebar, collapsible to an icon rail; collapsed state survives reload.
2. Mobile/tablet: a labelled menu trigger opens a modal drawer; focus is trapped; Escape closes it; navigation closes it.
3. The top bar remains usable at narrow widths without overlapping controls.
4. Content spacing and headings remain readable at 200% zoom.

### 6. Theming

1. Light, dark, and system themes are selectable and persist across reloads.
2. System mode follows `prefers-color-scheme` changes.
3. No hydration warning and no visible flash of the wrong theme.
4. Shell surfaces, borders, text, focus rings, and sidebar tokens have AA contrast in both themes.
5. Existing authenticated pages render legibly in both themes after migration.

### 7. Accessibility

1. The skip link is the first focusable element and moves focus to `#main-content`.
2. Landmarks are correct: primary `nav` is labelled, `main` is unique, and the header is identifiable.
3. All shell controls have accessible names; icon-only buttons have `sr-only` text.
4. Keyboard order is logical; dropdowns, the switcher, and the drawer are fully keyboard-operable.
5. Focus-visible styles are present on every interactive element.
6. Reduced-motion preferences are respected by drawer and menu transitions.
7. Interactive targets meet a 44×44 px minimum where the design allows.

## Security requirements

- Derive user identity only from the verified Better Auth session.
- Treat the workspace cookie as untrusted input. Validate it against a database membership on every request.
- Keep authorization in the workspace service/policy layer. The shell must not implement its own permission logic.
- Pass only non-sensitive, serializable data to client components: no session tokens, invitation tokens, owner ids, or full member records.
- Do not expose pending invitations to roles that cannot manage them.
- Reuse the existing secure cookie options (`httpOnly`, `sameSite=lax`, `secure` in production, path `/`, one-year expiry).
- Do not log cookies, tokens, or session identifiers.
- Render all user-controlled text as text; no unsafe HTML.
- No new public endpoints. No changes to public-form or invitation-token handling.

## Performance and Next.js requirements

- This app runs Next.js 16.5 with `cacheComponents: true` and `partialPrefetching: true`. Keep both enabled.
- `instant` cannot be used in Client Components. The shell layout is a Server Component and should set `export const instant = false` because session and cookie access block; pages may opt into validation where they can render a useful static shell.
- Wrap session-dependent regions in `<Suspense>` with skeletons that preserve final dimensions to avoid layout shift.
- Memoize session and workspace context per request so the shell and page do not repeat database queries.
- Keep the shell free of client-side data fetching and heavy client bundles.
- Do not convert the whole dashboard to Client Components to simplify menus; push client boundaries down to the interactive leaves.
- Sidebar navigation uses `<Link>` so prefetching works. Do not disable prefetching globally.
- Production build must pass without new `instant`/static-shell errors.

## Testing and verification

### Unit tests (Vitest)

- `pickActiveWorkspace`: valid cookie, missing cookie, unknown id, empty list, deterministic fallback ordering.
- Cookie constant and options are shared by the resolver and actions.
- Navigation active matching for `/dashboard`, `/workspaces`, `/workspaces/[id]`, and unrelated paths.
- Dashboard action visibility for all four roles, including that viewers/editors never receive an invitation count.
- Role-gated rendering helpers return no owner-only actions for admins.
- Any new formatting helpers (dates, counts, initials) handle empty and edge inputs.

### Integration tests (where the configured database is available)

- Context returns only memberships for the actor.
- Stale cookie falls back without error.
- No provisioning write occurs when memberships exist (assert no new workspace row).
- Empty membership triggers exactly one default workspace under repeated calls.
- Overview counts match seeded members and pending invitations; invitation count is `null` for non-administrators.
- Switching to a non-member workspace is rejected and leaves the cookie unchanged.

If the database is unavailable, report the integration tests as blocked and cover the behavior through targeted E2E instead of claiming success.

### Playwright tests

Add `e2e/dashboard.spec.ts` and extract shared registration/verification helpers if duplication grows.

- Unauthenticated `/dashboard` redirects to `/login`.
- Login lands on `/dashboard`; the shell shows the user, workspace, and active nav.
- Workspace switcher changes the active workspace and updates dashboard content.
- A second workspace created by the same owner appears in the switcher.
- Invited member with `EDITOR` or `VIEWER` role sees no invitation controls; owner/admin does.
- Mobile viewport: drawer opens, navigates, closes, and traps focus.
- Theme toggle switches to dark, persists after reload, and returns to system.
- Skip link focuses `main`.
- Existing auth and workspace specs still pass after route-group migration and URL expectations are updated.

Test hygiene:

- Scope locators to `nav`, `main`, or a region. Do not add another generic `role="status"` to the persistent shell; a duplicate previously caused strict-mode failures in the workspace suite.
- Keep the existing single-worker configuration unless a verified reason requires otherwise.
- Use real accounts and real database state; do not stub authorization.

### Required project checks

Run and report actual results:

| Check | Command |
|---|---|
| Typecheck | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit/integration | `pnpm test` |
| E2E | `pnpm test:e2e` |
| Build | `pnpm build` |
| Formatting | `pnpm format:check` |
| Database sanity | `pnpm db:check` (when PostgreSQL is available) |

Do not claim a check passed if it did not run. Report blocked checks and the reason.

## Implementation sequence and ownership

The work has three real dependency layers. Parallelize only where file ownership is disjoint.

### Task A — Design system foundation (Frontend)

Files: `package.json`, `pnpm-lock.yaml`, `components.json`, `src/app/globals.css`, `src/lib/utils.ts`, `src/components/theme-provider.tsx`, `src/components/ui/*`.

- Install and verify shadcn/ui for Tailwind v4 and React 19.
- Add tokens, dark variant, theme provider, and the primitives required by the shell.
- Ensure existing pages still compile and render before the shell exists.

### Task B — Workspace context and read models (Backend/Database)

Files: `src/server/modules/workspaces/workspace-cookie.ts`, `workspace-context.ts`, `workspace.service.ts`, related tests.

- Extract the cookie constant and options.
- Add the pure picker and the cached context resolver.
- Add the read-only membership path and overview query.
- Keep MVP-04 behavior and owner invariants intact.
- This task does not touch UI files and may run in parallel with Task A.

### Task C — Shell and route migration (Frontend)

Files: `src/app/(dashboard)/**`, `src/components/shell/**`, `src/features/dashboard/**`, `src/app/invitations/accept/page.tsx` (import only).

- Move authenticated pages into the route group and remove duplicated page frames.
- Build the shell, navigation, switcher, menus, drawer, and dashboard home.
- Wire the switch action and role-gated actions.
- Depends on A and B.

### Task D — Auth entry points, tests, documentation (Full stack)

Files: auth form defaults, `src/lib/workspace-invitation.ts` and its test, `e2e/**`, README/docs.

- Change post-auth defaults to `/dashboard` while preserving invitation callbacks.
- Update existing E2E expectations.
- Add unit and browser coverage for the shell.
- Document the shell, tokens, route structure, and active-workspace rule.
- Depends on C.

### Integration

The Orchestrator reviews the combined diff, resolves shared-file edits, runs all checks, and verifies:

- No page renders two `<main>` elements or two headers.
- No route URL changed unintentionally.
- No authorization check was moved into client code.
- No migration was added without justification.
- Existing workspace and auth journeys still pass.

## Risks and open implementation details

- **shadcn CLI assumptions.** The CLI may assume a Tailwind config file or produce a palette that conflicts with the existing brand. Review generated files; Tailwind v4 is CSS-first.
- **Strict-mode locator collisions.** Adding shell status elements can break tests that use unscoped `getByRole("status")`. Prefer scoped locators and avoid persistent global status regions.
- **Route move imports.** `src/app/invitations/accept/page.tsx` imports workspace actions by path. Update it and search for other path-based imports.
- **Provisioning on the hot path.** The most likely regression is accidentally calling `ensureDefaultWorkspace` on every dashboard request. Test the read-only path explicitly.
- **Next 16 static-shell validation.** Authenticated layouts are dynamic by nature. Use `instant = false` at the layout, stream dynamic regions, and keep the build green rather than disabling Cache Components.
- **Theme flash.** Follow the `next-themes` server-rendering pattern; do not read `localStorage` during render.
- **Existing hardcoded palette.** Fully tokenizing every auth page is out of scope. Migrate shelled pages and shared shell surfaces; list any remaining hardcoded palette as a follow-up.
- **Cookie races.** Two tabs can switch workspaces independently. Last write wins; every request still revalidates membership, so this is a preference race, not a security issue.
- **Empty-state honesty.** Do not add "0 responses" cards or a fake recent-activity list just to fill the dashboard.

## Definition of done

- All included journeys and acceptance criteria are implemented.
- The authenticated app renders inside one responsive, accessible shell with working light/dark/system themes.
- `/dashboard` is the post-authentication home and shows only real workspace data.
- Active-workspace resolution is centralized, cached per request, and never used as authorization.
- Existing workspace, invitation, account, and authentication behavior is preserved; URLs are unchanged except the new `/dashboard`.
- Unit, integration (where available), and E2E coverage exists for the new behavior, and the existing suites pass.
- Typecheck, lint, tests, build, formatting, and database sanity have been run with results reported.
- Documentation is updated and remaining limitations are explicit.
- No critical acceptance criterion or required check is failing.

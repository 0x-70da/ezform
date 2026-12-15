# FormFlow

FormFlow is a multi-tenant SaaS platform for building, publishing, and managing interactive online forms.

## Technology Stack

- Next.js App Router
- React and TypeScript
- Zustand for scoped complex builder state
- Tailwind CSS
- shadcn/ui with Base UI primitives
- next-themes for light, dark, and system themes
- pnpm
- Oxlint
- Prettier
- Vitest
- Playwright
- PostgreSQL
- Drizzle ORM and Drizzle Kit
- Better Auth
- React Hook Form and Zod
- Resend for authentication email

## Prerequisites

- Node.js 22.12 or newer
- pnpm 12 or newer

## Installation

```bash
pnpm install
```

## Development

```bash
pnpm dev
```

The application is available at `http://localhost:3000` by default.

## Available Commands

- `pnpm dev` - start the development server
- `pnpm build` - create a production build
- `pnpm start` - start the production server
- `pnpm lint` - run Oxlint
- `pnpm typecheck` - run the TypeScript compiler
- `pnpm test` - run the Vitest suite
- `pnpm format` - format project files
- `pnpm format:check` - verify formatting

## Project Structure

- `src/app/` - App Router pages, layouts, and route entry points
- `src/components/auth/` - reusable authentication and account UI
- `src/components/shell/` - authenticated application shell and navigation
- `src/components/ui/` - shared shadcn/ui primitives
- `src/features/` - domain-owned feature UI
- `src/server/` - server-only application modules and infrastructure
- `src/lib/` - shared client-safe validation and helpers
- `mvp/` - sequential implementation scopes
- `docs/` - architecture and decision records

## Architecture

FormFlow uses a single Next.js application organized as a Modular Monolith. Route Handlers and Server Actions are Next.js server entry points; domain business logic belongs in server-side modules with clear boundaries.

Before changing the architecture or implementation scope, read `PLAN.md`, `AGENTS.md`, and the relevant MVP document.

## Database

Copy `.env.example` to `.env` for local development. Its credentials are local-only defaults; never reuse them outside a development machine. Start PostgreSQL with `docker compose up -d` and wait for the `postgres` service health check. `DATABASE_URL` is used by the application and Drizzle Kit.

- Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`; set `BETTER_AUTH_URL` to the canonical app origin. Production requires HTTPS, a strong secret, `RESEND_API_KEY`, and `EMAIL_FROM`.
- `pnpm dev` starts the Compose `postgres` service and waits for health before launching Next.js. `pnpm start` does not start Docker.
- Apply tracked schema changes with `pnpm db:migrate` after confirming `DATABASE_URL` points to the intended local/test database.
- `pnpm db:generate` - generate a reviewed SQL migration from the schema
- `pnpm db:migrate` - apply pending migrations to the database in `DATABASE_URL`
- `pnpm db:check` - run a safe connectivity check
- `pnpm test:e2e` - run Chromium authentication journeys against the local PostgreSQL database using a protected, in-memory test email sink
- `pnpm test:browserstack` - run the Playwright suite on BrowserStack Automate; provide `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` in the environment
- `pnpm test:e2e:install` - install the Playwright Chromium browser

Stop the database without removing its data using `docker compose down`. To intentionally reset local data, run `docker compose down --volumes`; this permanently deletes the named `formflow-postgres-data` volume. Do not run that command against a non-local environment.

The database client is server-only. MVP-02 introduced the Better Auth-compatible `user` table and the workspace tables; MVP-03 adds authentication storage while leaving workspace behavior for later milestones. See [MVP-02](mvp/MVP-02.md) for the foundational schema and migration details.

Authentication uses Better Auth with Drizzle-backed user, session, account, verification, and rate-limit tables. Verification and password-reset emails are sent by Resend in normal development/production; email links and tokens are never written to logs. The Playwright config enables a test-only in-memory sink and protects its local inbox endpoint with an ephemeral secret. Never enable that test mode in production.

The authenticated `/account` page supports profile-name and password changes, email verification status, and listing/revoking other sessions. MVP-04 adds authenticated workspace onboarding, switching, ownership controls, member administration, and verified-email invitations with server-side role checks. Account deletion remains disabled; ownership and data-retention requirements must be resolved before a future account-deletion flow is introduced. See [MVP-04](mvp/MVP-04.md) for the workspace contract.

Authenticated pages use a shared dashboard shell at `/dashboard`, `/workspaces`, `/forms`, and `/account`; the `(dashboard)` route group does not change those URLs. The shell provides responsive navigation, workspace switching, account actions, and light/dark/system themes. The active-workspace cookie is an untrusted preference: each server request validates it against the signed-in user's memberships and falls back to an authorized workspace. Forms are workspace-scoped drafts with search, lifecycle management, role-based access, and a versioned v2 definition (v1 documents migrate in memory on read). Definitions are strictly validated, limited to 256 KiB, and saved with a monotonically increasing revision to prevent stale writes. The question registry defines 13 question types, each with a matching builder configuration editor. The builder's Appearance panel offers five contrast-checked theme presets plus custom colors, typography, and style settings that are enforced by the shared definition schema. The builder supports bounded undo/redo, explicit revision-aware saving (with a leave-without-saving confirmation dialog), retry after a failed save, and versioned browser recovery for valid unsaved definitions. A live publish-readiness panel lists what would block publishing (incomplete questions, choice-option problems, screen titles, theme contrast), and an authenticated preview page renders the last saved draft in its chosen layout and theme — read-only. Published snapshots render at `/f/[slug]` with interactive respondent controls validated by the same generated Zod schema the server will reuse for submissions — themed question cards with progress and a sticky submit bar for classic forms, or one question at a time with restrained transitions (and full reduced-motion support) for conversational forms. Owners and admins publish immutable snapshots of the draft from the form page or builder; respondents only ever see the latest published version, and draft edits stay private until republished. Response collection arrives in a later milestone. Local recovery expires after seven days and is limited to 1 MiB per draft; it contains no respondent answers or authentication data. The dashboard does not invent form or response metrics. See [MVP-05](mvp/MVP-05.md) for the shell and active-workspace contract, [MVP-06](mvp/MVP-06.md) for the form lifecycle boundary, [MVP-07](mvp/MVP-07.md) for the definition schema and revision contract, [MVP-09](mvp/MVP-09.md) for question configuration, and [MVP-10](mvp/MVP-10.md) for builder state and recovery behavior, and [MVP-11](mvp/MVP-11.md) for themes and appearance customization, and [MVP-12](mvp/MVP-12.md) for preview and publish-readiness validation, [MVP-13](mvp/MVP-13.md) for the public renderer, [MVP-14](mvp/MVP-14.md) for the conversational experience, [MVP-15](mvp/MVP-15.md) for the classic experience, and [MVP-16](mvp/MVP-16.md) for publishing and public URLs.

`updated_at` defaults to the current database time on insert and is refreshed by Drizzle on updates made through the application client; it is not a database trigger. Workspace owner deletion is restricted, while memberships are removed when their workspace or user is deleted. MVP-04 must keep `workspaces.owner_id` aligned with an `OWNER` membership.

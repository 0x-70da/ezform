# FormFlow

FormFlow is a multi-tenant SaaS platform for building, publishing, and managing interactive online forms.

## Technology Stack

- Next.js App Router
- React and TypeScript
- Tailwind CSS
- pnpm
- Oxlint
- Prettier
- Vitest
- PostgreSQL
- Drizzle ORM and Drizzle Kit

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
- `src/components/` - reusable presentation components
- `src/features/` - domain-oriented client features
- `src/server/` - server-only application modules and infrastructure
- `src/lib/` - shared framework-safe utilities
- `mvp/` - sequential implementation scopes
- `docs/` - architecture and decision records

## Architecture

FormFlow uses a single Next.js application organized as a Modular Monolith. Route Handlers and Server Actions are Next.js server entry points; domain business logic belongs in server-side modules with clear boundaries.

Before changing the architecture or implementation scope, read `PLAN.md`, `AGENTS.md`, and the relevant MVP document.

## Database

Copy `.env.example` to `.env` for local development. Its credentials are local-only defaults; never reuse them outside a development machine. Start PostgreSQL with `docker compose up -d` and wait for the `postgres` service health check. `DATABASE_URL` is used by the application and Drizzle Kit.

- `pnpm db:generate` - generate a reviewed SQL migration from the schema
- `pnpm db:migrate` - apply pending migrations to the database in `DATABASE_URL`
- `pnpm db:check` - run a safe connectivity check

Stop the database without removing its data using `docker compose down`. To intentionally reset local data, run `docker compose down --volumes`; this permanently deletes the named `formflow-postgres-data` volume. Do not run that command against a non-local environment.

The database client is server-only. The foundational schema contains the Better Auth-compatible `user` table and the workspace tables needed by later milestones; authentication and workspace behavior remain out of scope. See [MVP-02](mvp/MVP-02.md) for schema and migration details.

`updated_at` defaults to the current database time on insert and is refreshed by Drizzle on updates made through the application client; it is not a database trigger. Workspace owner deletion is restricted, while memberships are removed when their workspace or user is deleted. MVP-04 must keep `workspaces.owner_id` aligned with an `OWNER` membership.

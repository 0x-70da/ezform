# MVP-02 — Database Infrastructure & Initial Schema

## 1. Objective

Implement the database foundation for FormFlow using PostgreSQL and Drizzle ORM.

This MVP must establish a reliable, maintainable database layer inside the existing single Next.js application. It must provide:

- A local PostgreSQL development environment.
- A server-only database connection.
- Drizzle ORM and Drizzle Kit configuration.
- A tracked, reproducible migration workflow.
- The initial foundational database schema required by the next milestones.
- Safe environment-variable handling.
- Database-level constraints and indexes.
- A verified database connectivity path and relevant tests.

This is an infrastructure and schema milestone, not a product-feature milestone.

Do not implement authentication flows, workspace management UI/business workflows, forms CRUD, or any later MVP functionality.

## 2. Mandatory Documentation Review

Before making changes, read and follow:

1. `AGENTS.md`
2. `PLAN.md`
3. `MVP-01.md`
4. The final implementation and repository state produced by MVP-01.
5. Any additional relevant instructions, including nested `AGENTS.md` files.

Treat `PLAN.md` section **25. Database Design** as the primary domain-schema reference. Also review:

- Section 23: Technology Stack and Single-Application Project Structure.
- Section 24: Backend Architecture.
- Section 29: Performance & Reliability.
- Section 30: Security.
- Section 33: Development Roadmap.

The roadmap sequence is:

- MVP-02: Database Infrastructure & Initial Schema.
- MVP-03: Authentication & Account Management.
- MVP-04: Workspace Management & Authorization.
- MVP-06 onward: Forms and response-related functionality.

Do not start or implement those later milestones as product features.

If any existing implementation decision conflicts with this document or the master plan, identify the conflict before changing existing work. Preserve valid MVP-01 work.

## 3. Architecture Constraints

The project must remain:

- One Next.js application rooted at the repository root.
- A Modular Monolith.
- Next.js App Router.
- TypeScript strict mode.
- pnpm as the package manager.
- PostgreSQL as the relational database.
- Drizzle ORM for database access and schema definitions.
- Drizzle Kit for migration generation and execution.

Database code belongs inside the existing `src/server/` boundary.

Do not introduce:

- Express or another backend server.
- tRPC.
- A monorepo or separate internal packages.
- Prisma or another ORM.
- A repository class layer by default.
- A generic database abstraction framework.
- Redis, queues, object storage, or unrelated infrastructure.
- Production deployment infrastructure.

Use current stable, mutually compatible package versions at implementation time. Verify package compatibility and the official Drizzle/PostgreSQL guidance instead of guessing APIs.

## 4. Repository Inspection & Preservation

Before implementation:

1. Inspect the full repository structure.
2. Inspect `package.json`, lockfile, TypeScript configuration, lint/test configuration, and existing scripts.
3. Inspect the existing `src/server/`, `src/lib/`, and environment configuration.
4. Inspect Git status and current branch.
5. Identify existing changes and preserve them.
6. Determine whether MVP-01 was completed successfully and whether its quality checks pass.

Do not recreate or replace the Next.js application.

Do not overwrite `AGENTS.md`, `PLAN.md`, `MVP-01.md`, or unrelated files.

Create only directories and files that have a real responsibility.

## 5. Technology & Dependencies

Use:

- `drizzle-orm`
- `drizzle-kit`
- A PostgreSQL driver supported by Drizzle and suitable for the project's Node.js runtime.
- `server-only` where useful to prevent accidental client-side imports.
- Zod for environment validation only if it fits the existing project setup and does not duplicate an existing solution.

Prefer a straightforward PostgreSQL driver integration. Select one driver and use it consistently; do not install multiple PostgreSQL drivers.

Do not install Better Auth solely to create database tables. Better Auth integration belongs to MVP-03. However, the initial user table must be designed to remain compatible with Better Auth's supported Drizzle schema.

Avoid adding database UI tools or optional dependencies unless there is a concrete development need.

## 6. Local PostgreSQL Environment

Provide a reproducible local development database using Docker Compose, unless the repository already has an equivalent working setup.

Create a root-level `compose.yaml` (or preserve the existing Compose filename if one is already established).

Requirements:

- Use an official PostgreSQL image with a pinned major version.
- Configure database name, username, password, and port through environment variables.
- Provide safe local-development defaults only where appropriate.
- Persist database data in a named Docker volume.
- Add a PostgreSQL health check.
- Do not expose credentials in committed files.
- Do not commit a real `.env` file.
- Do not configure production database credentials.
- Document how to start, stop, and reset the local database.

The local database must be independently startable and stoppable.

Do not automatically delete the database volume during normal development or verification.

If Docker is unavailable in the execution environment, continue with independent implementation work and report the limitation. Do not claim database integration tests passed without a reachable database.

## 7. Environment Configuration

Update `.env.example` with the variables required by the local database setup and application connection.

At minimum, define and document:

- `DATABASE_URL`

If Compose needs separate variables for its container configuration, define those clearly and ensure the application connection URL matches the Compose service.

Requirements:

- Never commit actual credentials.
- Never print secrets in logs or final reports.
- Validate required environment variables at the server boundary.
- Fail with a clear, actionable configuration error when `DATABASE_URL` is missing or malformed.
- Do not silently fall back to a production or remote database.
- Do not expose database credentials through `NEXT_PUBLIC_` variables.
- Keep environment parsing server-only.

If an environment validation utility already exists, extend it rather than creating a duplicate.

## 8. Database Module Structure

Use a simple structure consistent with the existing project. A recommended direction is:

```text
src/
└── server/
    └── db/
        ├── index.ts
        ├── client.ts
        ├── schema/
        │   ├── index.ts
        │   ├── users.ts
        │   └── workspaces.ts
        └── ...
drizzle/
├── migrations/
└── ...
drizzle.config.ts
compose.yaml
```

Adapt this to the actual repository conventions. Do not create empty files or unnecessary layers.

Responsibilities:

- `client.ts`: create and configure the PostgreSQL client and Drizzle instance.
- `index.ts`: expose the server-side database entry point.
- `schema/`: define tables, enums, relations, and inferred types.
- `schema/index.ts`: export schema definitions for Drizzle configuration and application use.
- `drizzle.config.ts`: configure schema discovery, migration output, dialect, and database credentials.

The database client must be server-only and must never be imported by Client Components or browser code.

Avoid creating a new connection for every query. Use a safe module-level connection strategy appropriate for the Next.js Node.js runtime.

Do not force Edge Runtime for database-backed code unless the chosen driver explicitly supports it and the project requires it.

## 9. Initial Schema Scope

Implement only the foundational tables needed by the upcoming Authentication and Workspace milestones.

### 9.1 Users

Create the foundational `user` table using Better Auth-compatible naming and field conventions.

At minimum, account for the standard Better Auth user fields:

- `id`
- `name`
- `email`
- `emailVerified`
- `image`
- `createdAt`
- `updatedAt`

Use the exact casing and column mapping expected by the selected Drizzle conventions and ensure it can be mapped cleanly to Better Auth in MVP-03.

Requirements:

- Primary key with a consistent non-guessable ID strategy.
- Unique email constraint.
- Required fields where appropriate.
- Appropriate timestamps.
- No password column unless explicitly required by the supported Better Auth schema.
- Do not implement registration, login, password handling, sessions, OAuth, or auth endpoints in this MVP.

**Important:** Do not invent a custom user schema that conflicts with Better Auth. Verify the currently supported Better Auth Drizzle schema conventions from official documentation or package documentation before finalizing the table shape. Document any intentional field-name mapping.

### 9.2 Better Auth Supporting Tables

Do not implement authentication behavior in MVP-02.

The `session`, `account`, and `verification` tables may be introduced in this milestone only if doing so is necessary to establish a complete Better Auth-compatible initial schema and the schema is verified against the supported Better Auth version intended for MVP-03.

If they are created:

- Follow Better Auth's actual Drizzle schema conventions.
- Include the expected indexes and unique constraints.
- Do not add custom auth fields without a documented need.
- Do not create authentication endpoints or UI.
- Clearly document that runtime integration is deferred to MVP-03.

If the exact supported schema cannot be verified without installing Better Auth, keep these tables out of scope and document that MVP-03 will generate/add them through the official supported schema workflow. Do not guess their structure.

### 9.3 Workspaces

Create the foundational `workspaces` table in preparation for MVP-04.

Fields based on `PLAN.md`:

- `id`
- `name`
- `slug`
- `logo_url`
- `owner_id`
- `created_at`
- `updated_at`

Requirements:

- `owner_id` references the user table.
- `slug` has a unique constraint.
- Add appropriate not-null constraints.
- Use consistent timestamp behavior.
- Define the deletion behavior for the owner foreign key deliberately; do not cascade-delete user accounts or workspaces accidentally.
- Do not implement workspace creation, switching, invitations, membership management, or authorization logic.

### 9.4 Workspace Members

Create the foundational `workspace_members` table in preparation for MVP-04.

Fields based on `PLAN.md`:

- `id`
- `workspace_id`
- `user_id`
- `role`
- `joined_at`

Requirements:

- Foreign keys to `workspaces` and `user`.
- A unique constraint on `(workspace_id, user_id)`.
- Define the initial workspace role values consistently with `PLAN.md`: `OWNER`, `ADMIN`, `EDITOR`, `VIEWER`.
- Use a PostgreSQL enum or another strongly constrained representation, choosing the simplest maintainable approach.
- Add indexes for workspace and user membership lookups.
- Define deletion behavior deliberately.
- Do not implement permission checks or workspace business services.

The initial schema should support an owner membership record, but the actual invariant that `workspaces.owner_id` matches an `OWNER` membership must be enforced by the workspace business workflow in MVP-04. Document this responsibility.

### 9.5 Future Tables — Explicitly Out of Scope

Do not create the following tables in MVP-02 unless an existing completed implementation already contains them and removing them would be destructive:

- `forms`
- `form_versions`
- `responses`
- `form_events`
- `uploads`
- `subscriptions`
- `plans`
- `usage_records`
- `payment_events`
- `webhook_endpoints`
- `webhook_deliveries`
- `audit_logs`

These belong to later feature milestones or should be introduced when their owning feature is implemented.

Do not create speculative tables just because they appear in the full database design in `PLAN.md`.

## 10. Schema Design Standards

Follow `AGENTS.md` and `PLAN.md`.

### Identifiers

- Use UUID primary keys consistently for application-owned entities.
- Choose a UUID generation strategy supported by PostgreSQL and Drizzle.
- Prefer database-generated UUIDs where appropriate so inserts from different execution paths remain safe.
- Do not mix incompatible ID formats across related tables.
- Follow Better Auth's expected ID handling for its tables.

### Timestamps

- Use timezone-aware timestamp columns.
- Store timestamps consistently in UTC.
- Define creation and update timestamp behavior explicitly.
- Ensure `updated_at` changes when a row is updated through the application's normal data-access path.
- Do not imply that Drizzle `$onUpdate` behavior is a database trigger; document where update behavior is enforced.

### Constraints

Use database constraints as the source of truth for data integrity:

- Primary keys.
- Foreign keys.
- Unique constraints.
- Not-null constraints.
- Check constraints where appropriate.
- Enum constraints for fixed role values.

Do not rely only on application-level validation for uniqueness or referential integrity.

### Indexes

Create indexes based on actual access patterns.

At minimum, consider:

- Unique index on `user.email`.
- Unique index on `workspaces.slug`.
- Index on `workspaces.owner_id`.
- Unique composite index on `workspace_members.workspace_id + workspace_members.user_id`.
- Index on `workspace_members.user_id`.
- Index on `workspace_members.workspace_id`.

Avoid redundant indexes when a unique constraint already creates the required index.

### Relations & Types

- Define Drizzle relations where they improve relational querying.
- Keep foreign keys in the database schema regardless of whether Drizzle relation helpers are used.
- Export inferred select and insert types for foundational tables where useful.
- Avoid duplicating types that Drizzle already infers.
- Do not add a generic repository layer.

## 11. Migrations

Use Drizzle Kit migrations as the tracked schema-change workflow.

Required capabilities:

- Generate migrations from schema changes.
- Apply migrations to the configured database.
- Inspect migration status or verify the resulting schema.
- Keep generated SQL migrations in version control.
- Ensure a fresh database can be created from the migration history.

Add clear package scripts, using the actual supported Drizzle Kit commands, such as:

- `db:generate`
- `db:migrate`
- `db:studio` (optional, only if useful)

Do not use `drizzle-kit push` as the normal project migration workflow.

Do not edit an already-applied migration to change its behavior. Generate a new migration instead.

Migration requirements:

- Review generated SQL before applying it.
- Ensure migration ordering is deterministic.
- Ensure foreign keys and indexes are created correctly.
- Avoid destructive operations.
- Do not run migrations against an unknown or production database.
- Do not use `DROP SCHEMA`, `DROP DATABASE`, or destructive reset commands as part of normal verification.
- If a clean database is required, use a dedicated local/test database and obtain confirmation before deleting any existing data.

## 12. Database Connection & Runtime Safety

Implement a database client suitable for the Next.js Node.js runtime.

Requirements:

- Keep the connection module server-only.
- Read `DATABASE_URL` from validated server environment configuration.
- Avoid creating a new connection pool/client for every request.
- Configure reasonable pool limits and connection timeouts.
- Handle connection errors without exposing credentials.
- Ensure the selected driver and pool behavior are compatible with the deployment direction in `PLAN.md` (Docker/VPS).
- Do not add serverless-specific complexity unless required by the chosen deployment target.
- Do not expose raw database clients to client-side modules.

Add a minimal database connectivity check that can be executed safely during development or testing.

Do not add a public unauthenticated database health endpoint. If a health check is exposed through an HTTP Route Handler, keep it development-only or protect it appropriately. A script or test is preferred for this milestone.

## 13. Database Utilities & Developer Experience

Provide concise documentation for:

### Starting PostgreSQL

Explain the Docker Compose command and required environment setup.

### Installing Dependencies

Use pnpm.

### Generating Migrations

Explain the migration generation command.

### Applying Migrations

Explain the migration command and required database state.

### Inspecting the Database

Document the available safe inspection method, such as Drizzle Studio if configured.

### Resetting Local Development Data

Explain exactly how to reset the local database, clearly warning that the operation deletes the local named volume. Do not run this reset automatically.

Update `README.md` with a concise database setup section.

If the project has a dedicated documentation directory, add a focused database setup document only if it provides meaningful detail beyond the README.

## 14. Testing Strategy

Use the existing Vitest setup from MVP-01.

Tests must verify real behavior.

### Schema & Configuration Tests

Where practical, test:

- Environment validation rejects missing or invalid `DATABASE_URL`.
- Database module cannot be imported from client-side code (use an appropriate static or architectural check if available).
- Schema exports are available and correctly typed.
- Enum values and schema constraints are represented correctly.

Do not write brittle tests that only inspect source-code strings.

### Database Integration Tests

When a dedicated test PostgreSQL database is available, verify:

- A fresh database accepts the generated migrations.
- Required tables exist.
- Unique email constraint works.
- Unique workspace slug constraint works.
- Duplicate workspace membership is rejected.
- Foreign key constraints reject invalid references.
- Valid inserts and relational queries work.
- Transactions roll back when an operation fails.

Use an isolated test database. Never run integration tests against production or an unknown database.

If PostgreSQL is unavailable in the environment:

- Run all database-independent tests.
- Report integration tests as `BLOCKED` or `NOT RUN`.
- Explain the exact missing prerequisite.
- Do not claim database integration tests passed.

Do not add a new testing framework.

## 15. Security Requirements

- Database credentials must remain server-side.
- Never expose `DATABASE_URL` to the browser.
- Never commit `.env` files containing secrets.
- Never log connection strings or passwords.
- Use parameterized queries through Drizzle.
- Validate environment variables.
- Enforce foreign keys and unique constraints.
- Avoid unsafe raw SQL; if raw SQL is necessary, parameterize values.
- Do not expose database errors or SQL details to public users.
- Do not create public database administration endpoints.
- Do not connect to production during implementation or tests.
- Preserve data and avoid destructive migration operations.

## 16. Agent Orchestration

The Orchestrator owns the implementation and final integration.

If multiple agents are available, divide work by independent responsibilities:

### Task A — Repository & Architecture Audit

- Inspect MVP-01 output and project instructions.
- Identify existing conventions.
- Propose the minimal database module structure.
- Do not modify shared configuration files.

### Task B — PostgreSQL & Drizzle Setup

- Configure the local PostgreSQL Compose service.
- Add required dependencies.
- Configure Drizzle Kit.
- Configure database scripts.
- Coordinate ownership of `package.json`, lockfile, and Compose configuration with the Orchestrator.

### Task C — Initial Schema

- Implement the user and workspace schema within the approved scope.
- Verify Better Auth compatibility for any auth-related tables that are included.
- Add constraints, indexes, relations, and inferred types.
- Generate and review migrations.

### Task D — Tests & Documentation

- Add relevant tests.
- Update README and database setup documentation.
- Verify the documented commands.

### Integration & Ownership

- Only one agent may own changes to `package.json` and the lockfile at a time.
- Only one agent may own `drizzle.config.ts` and migration generation at a time.
- Do not allow concurrent agents to generate migrations.
- Do not let multiple agents edit the same schema files simultaneously.
- The Orchestrator must review all code and SQL migrations.
- If subagents are unavailable, execute the work sequentially.

Do not parallelize tasks that have direct dependencies merely to increase agent count.

## 17. Acceptance Criteria

### Infrastructure

- [ ] PostgreSQL local development setup is documented and reproducible.
- [ ] Docker Compose configuration has a persistent named volume and health check.
- [ ] `DATABASE_URL` is documented in `.env.example`.
- [ ] Environment validation is server-side and safe.
- [ ] Database connection module is server-only.
- [ ] PostgreSQL driver and Drizzle ORM are configured correctly.
- [ ] Drizzle Kit configuration works.

### Schema

- [ ] Foundational user schema is compatible with the intended Better Auth integration.
- [ ] `workspaces` table exists with the fields defined in `PLAN.md`.
- [ ] `workspace_members` table exists with the fields and role values defined in `PLAN.md`.
- [ ] Foreign keys are correct.
- [ ] Unique constraints and required indexes exist.
- [ ] Timestamps use consistent timezone-aware types.
- [ ] No speculative future feature tables were introduced.
- [ ] No authentication or workspace product behavior was implemented.

### Migrations

- [ ] Drizzle migration generation works.
- [ ] Migration SQL is reviewed.
- [ ] Migrations apply successfully to a clean local database.
- [ ] A fresh database can be reconstructed from committed migration files.
- [ ] No destructive database operation was used against unknown or production data.

### Quality

- [ ] TypeScript typecheck passes.
- [ ] Oxlint passes.
- [ ] Prettier check passes.
- [ ] Existing Vitest tests pass.
- [ ] New relevant tests pass.
- [ ] Production build succeeds.
- [ ] README/database setup instructions are accurate.

## 18. Verification Commands

Run the actual scripts configured in the repository. The expected workflow will be similar to:

```bash
pnpm install
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Also verify database connectivity using the project's implemented safe check.

Before applying migrations:

1. Confirm the database host and database name.
2. Confirm it is a local development/test database.
3. Review the generated migration SQL.
4. Do not proceed if the target database is unknown or appears to be production.

If any command fails:

1. Identify the root cause.
2. Fix implementation issues.
3. Re-run the failed command.
4. Re-run dependent checks.

Do not hide failures, weaken existing checks, or report unverified success.

## 19. Out of Scope

Do not implement:

- Better Auth runtime configuration.
- Registration, login, logout, or session handling.
- Password hashing or OAuth.
- Authentication pages or endpoints.
- Workspace creation, update, deletion, switching, or invitations.
- Workspace authorization or role enforcement.
- Dashboard UI.
- Forms CRUD.
- Form definition or question schemas.
- Form versions.
- Responses or submissions.
- Analytics events.
- File upload/storage integrations.
- Billing, subscriptions, or payments.
- Redis or background jobs.
- Production deployment or production database provisioning.
- Any later MVP.

MVP-02 prepares the database foundation and foundational schema only.

## 20. Final Review

Before marking the MVP complete:

- Review all changed files.
- Review the generated SQL migration files.
- Verify foreign keys, constraints, indexes, and deletion behavior.
- Verify no secrets were committed or printed.
- Verify no client-side module imports the database client.
- Verify no future product features were implemented.
- Verify all existing MVP-01 behavior remains intact.
- Confirm the database can be reconstructed from migrations on a clean local database, if the environment permits.

## 21. Final Delivery Report

Provide a structured final report.

### A. Documentation Review

List the documentation files reviewed and summarize the relevant architecture constraints.

### B. Implementation Summary

Explain the PostgreSQL, Drizzle, environment, and schema work completed.

### C. Schema Summary

List every table created, its purpose, important constraints, and indexes.

Explicitly identify any Better Auth supporting tables that were deferred.

### D. Migrations

List migration files, explain the SQL changes, and confirm whether they were applied to a clean local database.

### E. Files Changed

List important created and modified files with their responsibilities.

### F. Verification Results

Use this table:

| Check | Result | Notes |
|---|---|---|
| Dependency installation | PASS / FAIL / BLOCKED | |
| PostgreSQL startup | PASS / FAIL / BLOCKED | |
| Database connectivity | PASS / FAIL / BLOCKED | |
| Migration generation | PASS / FAIL / BLOCKED | |
| Migration application | PASS / FAIL / BLOCKED | |
| Schema constraints | PASS / FAIL / BLOCKED | |
| TypeScript | PASS / FAIL / BLOCKED | |
| Oxlint | PASS / FAIL / BLOCKED | |
| Prettier | PASS / FAIL / BLOCKED | |
| Vitest | PASS / FAIL / BLOCKED | |
| Production build | PASS / FAIL / BLOCKED | |

Use honest results. Do not mark a check as PASS unless it was actually executed successfully.

### G. Security Review

Report how secrets, server-only access, SQL parameterization, and migration safety were handled.

### H. Issues & Decisions

List blockers, assumptions, deferred items, and any decisions requiring project-owner approval.

### I. MVP-03 Readiness

Explain whether the database schema is ready for MVP-03 Authentication & Account Management. Identify any remaining dependency or schema adjustment required.

**Stop after completing MVP-02 and delivering the final report. Do not start MVP-03 automatically. Wait for explicit approval.**

---

**End of MVP-02.**

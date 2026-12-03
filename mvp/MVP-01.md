# MVP-01 — Project Foundation & Next.js Setup

## 1. Objective

Establish the initial FormFlow development environment and repository foundation.

This MVP is responsible for creating a clean, production-oriented **single Next.js application** using pnpm, Next.js, React, and TypeScript. The application will follow the Modular Monolith architecture defined in `PLAN.md`.

The result must be a working, maintainable foundation that supports the future implementation of FormFlow modules.

This MVP must not implement product functionality such as authentication, forms, workspaces, or the Form Builder.

## 2. Mandatory Context

Before implementation, read:

- `PLAN.md`
- `AGENTS.md`
- Existing repository documentation.

Follow the architectural and technology decisions established in those documents.

The Orchestrator must inspect the repository before creating, replacing, or modifying files.

Do not assume the repository is empty.

## 3. Technology Requirements

Use:

- pnpm as the package manager.
- Next.js with the App Router.
- React.
- TypeScript 7 with strict mode.
- Tailwind CSS.
- Oxlint.
- Prettier.
- Vitest.

Use compatible current stable versions at implementation time.

Use one Next.js application rooted at the repository root.

Do not introduce:

- Repository orchestration tools or a multi-project repository structure.
- Express or another backend framework.
- tRPC.
- Database integrations, authentication, Redis, or external infrastructure in this MVP.

Do not install dependencies that are not needed for this foundation.

## 4. Repository Structure

Establish a minimal structure similar to:

```text
formflow/
├── public/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   ├── features/
│   ├── server/
│   └── lib/
├── docs/
│   ├── architecture/
│   └── decisions/
├── mvp/
├── .env.example
├── .gitignore
├── .prettierignore
├── .prettierrc.json
├── AGENTS.md
├── PLAN.md
├── package.json
├── pnpm-lock.yaml
├── next.config.ts
├── tsconfig.json
└── README.md
```

This is the initial structure, not a requirement to create empty directories. Create only directories and files that have an actual purpose.

The repository must have:

- One root `package.json`.
- One root `pnpm-lock.yaml`.
- No separate internal package manifests.

## 5. Root Project Configuration

Configure the root `package.json` for the Next.js application.

Include useful scripts:

- `dev`
- `build`
- `start`
- `lint`
- `typecheck`
- `test`
- `format`
- `format:check`

Use the actual commands supported by the selected stable versions. Do not add unnecessary scripts or dependencies.

Use pnpm consistently. Record the package manager version in `package.json` using the `packageManager` field when appropriate.

Do not configure workspace scripts or task orchestration.

## 6. Next.js Application

Create the application at the repository root.

Requirements:

- Next.js App Router.
- React.
- TypeScript 7 strict mode.
- Tailwind CSS.
- OxLint.
- Prettier compatibility.
- Responsive base layout.
- Correct metadata configuration.
- Proper font loading strategy.

The application must start successfully through:

```bash
pnpm dev
```

The development server should expose the web application at its configured local URL.

## 7. Initial UI

Create a simple but polished FormFlow foundation page.

This is not a full dashboard implementation.

Include:

- FormFlow branding.
- A short product description.
- A simple welcome section.
- A clean visual design.
- Responsive behavior.
- A clear initial application state.

Use a modern SaaS design direction.

Do not create fake dashboard metrics, fake forms, fake responses, or nonfunctional buttons.

Do not spend excessive time on marketing design. The purpose is to verify the frontend foundation.

## 8. Application Organization

Prepare the root `src/` structure for the future Modular Monolith without implementing future modules prematurely.

Use these conventions:

- `src/app/`: Next.js routes, layouts, loading/error boundaries, and Route Handlers.
- `src/components/`: Reusable presentation components that are not owned by one feature.
- `src/features/`: Domain-oriented UI and client-side feature code as features are introduced.
- `src/server/`: Server-only business modules and infrastructure code as needed.
- `src/lib/`: Small shared utilities that are safe for their intended runtime.

Do not create placeholder modules for authentication, workspaces, forms, or other future features.

Do not create separate internal packages. Keep domain boundaries through folders and module APIs inside this application.

## 9. TypeScript Configuration

Configure:

- Strict mode.
- Appropriate module resolution for the selected Next.js version.
- A consistent `@/*` alias for `src/*` if appropriate.
- No unnecessary compiler overrides.

Avoid broad aliases that make module boundaries unclear.

## 10. Code Quality Tooling

### Oxlint

Configure Oxlint for the actual installed Next.js and TypeScript versions.

Ensure the rules do not conflict with Prettier.

### Prettier

Configure a consistent formatting standard.

Add appropriate ignore rules.

### Vitest

Set up a minimal working test environment.

Create at least one real unit test proving that the test runner works.

Do not add application tests for features that do not exist yet.

## 11. Environment Configuration

Create `.env.example`.

At this stage, no production secrets or external service credentials are required.

Prepare a safe environment configuration strategy.

Do not create fake credentials.

Do not commit actual `.env` files.

If environment validation is not needed yet, do not introduce an unnecessary environment validation framework.

## 12. Git & Repository Hygiene

Configure `.gitignore` for:

- `node_modules`.
- Build outputs.
- Next.js generated files.
- Coverage.
- Environment files.
- Local temporary files.
- Editor-specific temporary files.

Preserve all existing user changes.

Do not initialize a new Git repository if one already exists.

Do not force any Git operations.

## 13. README.md

Create a useful project README containing:

### Project Overview

What FormFlow is.

### Technology Stack

Main technologies.

### Prerequisites

Required runtime and package manager.

### Installation

```bash
pnpm install
```

### Development

```bash
pnpm dev
```

### Available Commands

Explain all root scripts.

### Project Structure

Explain the major directories inside the single Next.js application.

### Architecture

Explain briefly that FormFlow uses a Modular Monolith within one Next.js application. Mention that Route Handlers and Server Actions are the Next.js server entry points, while domain business logic belongs in server-side modules.

### Development Guidelines

Reference `AGENTS.md` and `PLAN.md`.

## 14. Agent Execution Strategy

The Orchestrator should divide this MVP into independent tasks while keeping shared root configuration under a single owner.

Suggested responsibilities:

### Task A — Repository Inspection & Architecture

Inspect the existing repository.

Determine whether the requested foundation can be added safely.

Produce a short implementation plan.

### Task B — Next.js Project Configuration

Configure:

- Root `package.json`.
- pnpm setup and lockfile.
- Next.js configuration.
- TypeScript settings.
- Tailwind CSS.
- Root tooling scripts.

### Task C — Next.js Application & Initial UI

Set up:

- App Router.
- Initial application page.
- Metadata.
- Responsive base layout.
- Font loading.

### Task D — Quality Tooling & Documentation

Set up:

- Oxlint.
- Prettier.
- Vitest.
- README.
- Environment example.
- Git ignore rules.

### Integration

The Orchestrator must coordinate dependencies and file ownership.

Do not allow parallel agents to overwrite shared configuration files such as `package.json`, `tsconfig.json`, `next.config.ts`, or lint/test configuration.

Some tasks may need to be executed sequentially when dependencies require it. Do not parallelize work merely to increase the number of agents.

## 15. Acceptance Criteria

### Repository

- [ ] One Next.js application exists at the repository root.
- [ ] One root `package.json` is configured.
- [ ] pnpm is configured as the package manager.
- [ ] The application remains a single installable Next.js project.
- [ ] No unnecessary dependencies are installed.

### Application

- [ ] Next.js App Router works.
- [ ] TypeScript strict mode is enabled.
- [ ] Tailwind CSS works.
- [ ] Responsive initial page renders.
- [ ] Metadata is configured.
- [ ] Development server starts successfully.

### Tooling

- [ ] OxLint works.
- [ ] Prettier works.
- [ ] Vitest works.
- [ ] At least one unit test passes.
- [ ] `pnpm typecheck` works.
- [ ] `pnpm build` succeeds.

### Documentation

- [ ] README is complete.
- [ ] `.env.example` exists.
- [ ] `.gitignore` is configured.
- [ ] Existing project documentation is preserved.

## 16. Verification Commands

Execute the appropriate commands from the repository root.

```bash
pnpm install
pnpm dev
```

Verify that the application loads successfully.

Then execute:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Use the actual configured scripts.

If any command fails:

1. Identify the root cause.
2. Fix the issue.
3. Re-run the failed command.
4. Re-run relevant dependent checks.

Do not report success based on command creation alone.

## 17. Out of Scope

Do not implement:

- Authentication.
- Better Auth.
- PostgreSQL.
- Drizzle ORM.
- Database schemas.
- Workspace business logic.
- Dashboard functionality.
- Form CRUD.
- Form Builder.
- Question types.
- Form Renderer.
- Responses.
- Analytics.
- Billing.
- AI features.
- Redis.
- Background jobs.
- File storage.
- External integrations.
- Express.
- tRPC.
- Splitting the application into independently installable projects.

These belong to future MVPs where specified in the roadmap.

## 18. Definition of Done

This MVP is complete when:

- The single-application repository foundation is working.
- The Next.js application runs.
- The initial page renders responsively.
- All configured quality tools work.
- Typecheck passes.
- Lint passes.
- Tests pass.
- Production build succeeds.
- Documentation is updated.
- No unrelated functionality was introduced.

## 19. Final Report

Provide a final report containing:

1. Repository structure created.
2. Technologies and versions installed.
3. Important configuration decisions.
4. Main files created or modified.
5. Commands executed.
6. Typecheck result.
7. Lint result.
8. Test result.
9. Build result.
10. Known limitations.
11. Any manual action genuinely required from the project owner.
12. Readiness for MVP-02.

Do not start MVP-02 automatically.

Wait for explicit authorization.

---

**End of MVP-01.**

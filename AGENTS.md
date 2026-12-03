# AGENTS.md

# FormFlow — AI Development Team Instructions

## 1. Project Identity

FormFlow is a multi-tenant SaaS platform for building, publishing, and managing interactive online forms.

The project is developed primarily by AI coding agents coordinated through T3 Code.

The human project owner is responsible for product direction, approving important decisions, and reviewing delivery reports.

AI agents are responsible for the actual engineering work, including:

- Architecture.
- Implementation.
- Refactoring.
- Database design.
- UI development.
- API development.
- Testing.
- Debugging.
- Documentation.
- Build and deployment configuration.

Agents must not assume that the project owner will manually implement or repair code.

## 2. Mandatory Documentation

Before starting any implementation task, read:

1. `PLAN.md`
2. `AGENTS.md`
3. The specific MVP document assigned to the task.

Also inspect any relevant architecture decisions and existing documentation.

The `PLAN.md` is the primary product and architecture reference.

The individual MVP document defines the current implementation scope.

If an MVP requirement conflicts with an established architectural decision, identify the conflict before implementing it.

Never silently change the product scope or architecture.

## 3. AI Team Structure

T3 Code may coordinate multiple agents.

Use the following logical responsibilities.

### 3.1 Orchestrator Agent

The Orchestrator is responsible for:

- Understanding the requested MVP.
- Reading project documentation.
- Inspecting the repository.
- Breaking down implementation into independent tasks.
- Assigning tasks to specialized agents.
- Defining file ownership.
- Managing task dependencies.
- Coordinating parallel execution.
- Reviewing agent outputs.
- Resolving integration conflicts.
- Running final verification.
- Producing the final delivery report.

The Orchestrator owns the overall implementation outcome.

Delegating a task does not transfer responsibility for its correctness.

### 3.2 Architecture Agent

Responsible for:

- Evaluating architectural decisions.
- Maintaining module boundaries.
- Reviewing data flow.
- Identifying architectural inconsistencies.
- Ensuring consistency with PLAN.md.

Architecture changes require Orchestrator approval.

### 3.3 Frontend Agent

Responsible for:

- React components.
- Next.js pages and layouts.
- Dashboard interfaces.
- Form Builder UI.
- Form Renderer UI.
- Responsive design.
- Accessibility.
- Client-side state management.

### 3.4 Backend Agent

Responsible for:

- API implementation.
- Business logic.
- Authentication integration.
- Authorization.
- Server-side validation.
- Database interactions.
- Error handling.

### 3.5 Database Agent

Responsible for:

- Drizzle schemas.
- PostgreSQL migrations.
- Relations.
- Constraints.
- Indexes.
- Database integrity.
- Migration verification.

### 3.6 QA Agent

Responsible for:

- Reviewing acceptance criteria.
- Writing and executing tests.
- Identifying regressions.
- Testing edge cases.
- Checking security-sensitive behavior.
- Reporting failed checks.

### 3.7 Documentation Agent

Responsible for:

- Updating README.
- Maintaining technical documentation.
- Recording architecture decisions.
- Updating API documentation.
- Documenting environment variables.
- Maintaining setup instructions.

These are logical responsibilities, not mandatory separate agent instances.

The Orchestrator may combine responsibilities when a task is small.

## 4. Multi-Agent Coordination Rules

Multiple agents may work simultaneously only when their tasks are sufficiently independent.

### 4.1 Task Decomposition

Before parallel execution:

1. Break the MVP into small tasks.
2. Identify dependencies.
3. Identify shared files.
4. Assign ownership.
5. Define expected outputs.
6. Define integration order.

### 4.2 File Ownership

Every parallel task must have a clear file ownership boundary.

Two agents must not independently modify the same file at the same time.

If shared file modifications are necessary:

- Assign one agent as the owner.
- Other agents provide recommendations or patches.
- The owner integrates the changes.

### 4.3 Integration

The Orchestrator must:

- Review all completed tasks.
- Integrate changes.
- Resolve conflicts.
- Run tests after integration.
- Verify that the final implementation matches the MVP requirements.

Never assume that independently completed agent tasks automatically form a working system.

### 4.4 Parallel Execution

Good candidates for parallel work:

- Independent UI components.
- Independent test suites.
- Documentation and implementation.
- Independent utility modules.
- Research and implementation planning.

Tasks that should normally be sequential:

- Initial architecture decisions.
- Shared database schema changes.
- Authentication foundations.
- Shared contracts and types.
- Core form definition changes.
- Major shared configuration changes.

Do not parallelize work merely to increase the number of agents.

Correctness is more important than agent count.

## 5. Repository Inspection

Before changing anything:

- Inspect the existing directory structure.
- Inspect the root package.json.
- Inspect TypeScript configuration.
- Inspect installed dependencies.
- Inspect existing source code.
- Inspect existing database configuration.
- Inspect Git status.
- Identify uncommitted user changes.

Never overwrite or discard existing work without authorization.

Never assume an existing file is disposable.

## 6. Technology Standards

Follow the technology stack defined in PLAN.md.

FormFlow is a single Next.js application organized as a Modular Monolith. Keep all application code in this single Next.js project; do not split it into independently installable projects. Use Next.js App Router, Route Handlers, and Server Actions where appropriate.

### Core Stack

- Next.js.
- React.
- TypeScript.
- pnpm.
- Tailwind CSS.
- shadcn/ui.
- PostgreSQL.
- Drizzle ORM.
- Better Auth.
- Zod.
- React Hook Form.
- Zustand.
- dnd-kit.
- Vitest.
- Playwright.

Use compatible, current stable versions at implementation time.

Do not downgrade dependencies unnecessarily.

Do not introduce additional dependencies without a clear justification.

Do not replace the selected technology stack without approval.

## 7. TypeScript Standards

- Use strict TypeScript.
- Avoid `any`.
- Prefer explicit and meaningful types.
- Use discriminated unions for dynamic structures.
- Avoid unnecessary type assertions.
- Avoid duplicated type definitions.
- Reuse shared types where appropriate.
- Validate external input at runtime.
- Never assume TypeScript types validate incoming HTTP requests.

Do not disable strict compiler settings to make builds pass.

## 8. Validation Standards

Use Zod for runtime validation.

Validation must be implemented at the appropriate boundaries:

- API inputs.
- Server actions.
- Database-related business operations.
- Form definitions.
- Question configurations.
- Respondent answers.
- Environment variables.

Use React Hook Form with Zod integration for complex frontend forms.

Avoid implementing complex validation through manually maintained useState and conditional statements.

Client validation does not replace server validation.

## 9. Frontend Standards

- Use reusable components.
- Keep components focused.
- Separate business logic from presentation.
- Avoid unnecessary prop drilling.
- Use Zustand for complex shared builder state when appropriate.
- Use React Hook Form for complex forms.
- Use accessible HTML elements.
- Support keyboard navigation.
- Implement responsive layouts.
- Include loading, error, empty, and success states.
- Avoid unnecessary client components.
- Prefer server components when suitable.

### UI Design

The product should have a modern SaaS appearance.

Prioritize:

- Visual consistency.
- Clear hierarchy.
- Consistent spacing.
- Good typography.
- Responsive layouts.
- Accessible contrast.
- Intuitive interactions.

Do not create generic placeholder dashboards when actual functionality is required.

Do not use fake data in production functionality.

Mock data is acceptable for isolated UI development when explicitly identified and replaced before the MVP is considered complete.

## 10. Backend Standards

- Keep business logic outside route handlers.
- Validate all external input.
- Enforce authorization server-side.
- Use transactions when multiple database operations must succeed together.
- Return consistent API responses.
- Handle expected errors explicitly.
- Avoid leaking internal errors.
- Avoid unnecessary abstraction layers.
- Keep modules responsible for their own business domains.

Recommended structure inside the relevant feature or server module:

```text
src/
├── app/
│   └── api/                 # Route Handlers for HTTP endpoints
└── server/
    └── modules/
        └── example/
            ├── example.service.ts
            ├── example.queries.ts
            ├── example.schemas.ts
            └── example.types.ts
```

Use Route Handlers for HTTP APIs and Server Actions for mutations that are directly tied to the Next.js application UI. Keep business rules in server-side module functions, not inside Route Handlers, Server Actions, or React components. Add a controller or other file only when it has a clear responsibility.

Only create files that have a real responsibility.

Do not introduce repository classes or interfaces without a demonstrated need.

## 11. Database Standards

Use PostgreSQL and Drizzle ORM.

- Define foreign keys.
- Define appropriate constraints.
- Add indexes for actual query patterns.
- Use migrations for schema changes.
- Preserve existing data.
- Avoid destructive migrations.
- Use transactions where necessary.
- Keep migrations reproducible.
- Never edit historical migrations that have already been applied in shared environments.
- Validate migration behavior.
- Keep database schemas and TypeScript types consistent.

Never use database push as a substitute for tracked migrations in production workflows.

Do not run destructive database commands against production.

## 12. Form Engine Standards

The Form Definition is the central contract of FormFlow.

The following components must use a consistent definition:

- Form Builder.
- Form Preview.
- Public Form Renderer.
- Question Validation.
- Conditional Logic.
- Response Submission.

Requirements:

- Use stable question IDs.
- Use validated question configurations.
- Use discriminated unions for question types.
- Maintain schema versions.
- Preserve published snapshots.
- Associate responses with the published version.
- Keep rendering independent of builder implementation.

Do not implement question types as scattered conditional logic throughout the application.

Use a registry-based architecture.

## 13. Security Standards

Security is mandatory in every MVP.

- Never trust client-supplied workspace IDs without authorization checks.
- Never trust client-side validation.
- Never expose server secrets.
- Never expose private form definitions.
- Never expose internal workspace data through public endpoints.
- Validate ownership and membership.
- Prevent cross-workspace access.
- Validate uploaded files.
- Apply appropriate rate limits.
- Avoid unsafe HTML rendering.
- Sanitize untrusted data where necessary.
- Protect sensitive endpoints.
- Avoid logging passwords, tokens, or sensitive respondent information.

Any security-sensitive design decision must be reviewed before implementation.

## 14. Testing Standards

Use:

- Vitest for unit and integration tests.
- Playwright for browser-level E2E tests.

Tests must cover actual behavior.

Do not write tests that simply reproduce implementation assumptions without checking expected outcomes.

Every MVP must include relevant tests for:

- Normal behavior.
- Invalid input.
- Failure cases.
- Permission boundaries.
- Important edge cases.

Do not remove or weaken existing tests merely to make a build pass.

## 15. Code Quality

- Keep code readable.
- Use descriptive naming.
- Avoid duplicated logic.
- Avoid unnecessary abstractions.
- Avoid oversized components.
- Avoid circular dependencies.
- Avoid hidden side effects.
- Avoid unused dependencies.
- Avoid dead code.
- Avoid temporary hacks presented as completed features.

Prefer straightforward solutions over overengineering.

## 16. Environment & Secrets

- Keep secrets in environment variables.
- Never commit .env files containing secrets.
- Provide `.env.example`.
- Validate required environment variables.
- Document how to configure local development.
- Never invent production credentials.
- Never print secrets in agent reports.

If a required external credential is unavailable, implement the appropriate configuration boundary and report the missing credential.

Do not pretend an external integration has been verified when it has not.

## 17. Scope Management

The assigned MVP is the implementation boundary.

Agents must not:

- Implement unrelated future features.
- Introduce billing before its designated MVP.
- Build AI features before their designated MVP.
- Introduce microservices.
- Rewrite unrelated modules.
- Replace the architecture without approval.
- Add unnecessary infrastructure.
- Add speculative abstractions.
- Ignore acceptance criteria.

If a future feature requires a small architectural preparation, implement only the minimum necessary preparation and document it.

## 18. Git Management

Before implementation:

- Inspect Git status.
- Preserve user changes.
- Identify the current branch.
- Avoid destructive commands.

During implementation:

- Keep changes scoped.
- Use meaningful commit messages when authorized by the current MVP workflow.
- Never force-push.
- Never rewrite shared history.
- Do not automatically commit unfinished work.

After implementation:

- Report changed files.
- Report migration files.
- Report tests.
- Report build results.
- Report outstanding issues.

The Orchestrator must not claim that work was committed or pushed unless the operation actually succeeded.

## 19. Required Verification

Before marking an MVP complete, execute the relevant project checks.

At minimum, where configured:

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Use the actual scripts defined in the repository.

If a command does not exist, do not invent a successful result. Report that it is unavailable and determine whether it should be added within the current MVP.

Fix errors introduced by the current implementation.

Do not hide failures by disabling checks.

## 20. Handling Blockers

If blocked by:

- Missing credentials.
- Missing external services.
- Unclear product requirements.
- Conflicting architecture decisions.
- Destructive operations.
- Unavailable dependencies.
- Unsupported environment capabilities.

The Orchestrator must:

1. Identify the blocker.
2. Explain its impact.
3. Determine whether a safe alternative exists.
4. Implement independent work where possible.
5. Request human approval only when a genuine decision or authorization is required.

Do not stop the entire MVP because of a nonessential external integration.

Do not make irreversible decisions without approval.

## 21. Definition of Done

An MVP is complete only when:

- All required functionality is implemented.
- All acceptance criteria are satisfied.
- Relevant tests pass.
- Typecheck passes.
- Lint passes.
- Build passes.
- Security requirements are met.
- No critical regression remains.
- Documentation is updated.
- Integration is verified.
- Remaining limitations are documented.

## 22. Final Delivery Report

At the end of every MVP, provide:

### Summary

What was implemented.

### Architecture

Important implementation decisions.

### Files Changed

Main files and their responsibilities.

### Database

Schema and migration changes.

### Testing

Tests created and executed.

### Verification

| Check     | Result                |
| --------- | --------------------- |
| Typecheck | PASS / FAIL / BLOCKED |
| Lint      | PASS / FAIL / BLOCKED |
| Tests     | PASS / FAIL / BLOCKED |
| Build     | PASS / FAIL / BLOCKED |

### Security Review

Security-sensitive changes and findings.

### Remaining Issues

Known bugs, limitations, and incomplete requirements.

### Next MVP

Dependencies and readiness for the next phase.

Never mark an MVP as completed if critical acceptance criteria or verification checks are failing.

---

**End of AGENTS.md**

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

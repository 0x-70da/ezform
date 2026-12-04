# MVP-03 — Authentication & Account Management

## 1. Objective

Implement FormFlow's authentication and basic account-management capabilities using **Better Auth**, integrated with the existing Next.js application and PostgreSQL/Drizzle database.

This milestone must deliver a secure, usable authentication foundation:

- User registration.
- Email/password login.
- Logout.
- Email verification.
- Forgot-password and password-reset flows.
- Server-side session retrieval and validation.
- Protected authenticated application routes.
- Basic account profile management.
- Password change where supported by the configured Better Auth version.
- Active-session visibility and revocation where supported.
- Explicitly defer account deletion until MVP-04 defines safe workspace ownership workflows.
- Appropriate authentication rate limiting and security controls.
- Automated tests for authentication and access boundaries.

The goal is to make identity and session management production-minded, while keeping workspace authorization for MVP-04.

## 2. Mandatory Documentation Review

Before making any changes, read and follow:

1. `AGENTS.md`
2. `PLAN.md`
3. `MVP-01.md`
4. `MVP-02.md`
5. The actual final repository state and implementation reports from MVP-01 and MVP-02.
6. Any nested `AGENTS.md` files or relevant project documentation.

Treat these parts of `PLAN.md` as authoritative:

- Section 4: Authentication & Account Management.
- Section 5: Workspace Management — especially the boundary between authentication and authorization.
- Section 23: Technology Stack and Single-Application Project Structure.
- Section 24: Backend Architecture.
- Section 25: Database Design, especially Better Auth's `user`, `session`, `account`, and `verification` tables.
- Section 28: Security Requirements.
- Section 29: Performance & Reliability.
- Section 33: Development Roadmap.

The roadmap sequence is:

- MVP-02: Database Infrastructure & Initial Schema.
- MVP-03: Authentication & Account Management.
- MVP-04: Workspace Management & Authorization.
- MVP-05: Dashboard UI & Application Shell.

MVP-03 must integrate with the actual schema and database infrastructure delivered by MVP-02. Do not assume the database schema matches an example; inspect it.

## 3. Architecture Constraints

The project must remain:

- One Next.js application rooted at the repository root.
- A Modular Monolith.
- Next.js App Router.
- TypeScript strict mode.
- pnpm.
- PostgreSQL.
- Drizzle ORM.
- Better Auth.
- Zod for application input validation where appropriate.
- React Hook Form for complex client-side forms, using the existing project conventions.
- Tailwind CSS and shadcn/ui for UI.

Use Next.js Route Handlers and Server Actions where appropriate.

Do not introduce:

- Express or another backend server.
- tRPC.
- A monorepo or separate internal packages.
- A second ORM.
- Custom JWT/access-token/refresh-token infrastructure.
- Hand-written password hashing or session storage.
- A custom authentication framework around Better Auth.
- Redis or an external session store unless an existing, explicit project requirement makes it necessary.
- Unnecessary controller/repository/service abstractions.

Better Auth is the source of truth for authentication, password handling, session lifecycle, and supported account-management operations.

## 4. Repository Audit & Preservation

Before implementation:

1. Inspect the repository structure and Git status.
2. Read the existing `package.json` and lockfile.
3. Inspect the database schema, migrations, Drizzle config, DB client, and environment validation.
4. Inspect existing route groups, layouts, components, UI primitives, forms, and styling conventions.
5. Inspect existing tests and test utilities.
6. Confirm the actual Better Auth-compatible user schema delivered by MVP-02.
7. Identify any gaps between MVP-02's schema and the Better Auth version selected for MVP-03.

Preserve all unrelated user changes and completed MVP-01/MVP-02 work.

Do not reset the database, delete migration history, or rewrite existing migrations.

If the existing schema needs changes for Better Auth:

- Explain the mismatch.
- Add a new forward migration.
- Preserve existing data.
- Do not silently rename/drop columns or tables.
- Do not modify an already-applied migration.

If a required schema change is destructive or risks data loss, stop that specific change and request project-owner approval.

## 5. Better Auth Version & Official Compatibility

Use the current stable Better Auth release that is compatible with the installed Next.js, Drizzle ORM, and PostgreSQL versions.

Before implementation, verify the official Better Auth documentation for:

- Next.js integration.
- Drizzle adapter.
- Email/password authentication.
- Email verification.
- Password reset.
- Session management.
- Account management.
- Trusted origins and cookie configuration.
- Rate limiting.
- Supported hooks/plugins relevant to this milestone.

Do not rely on outdated tutorials or invent Better Auth APIs.

Use the official Better Auth schema requirements for the selected version. If the installed schema differs from MVP-02, create a safe forward migration and document it.

Avoid adding optional Better Auth plugins unless they directly satisfy an in-scope requirement.

## 6. Better Auth Server Configuration

Create a single server-side Better Auth instance in the existing `src/server/` structure.

A reasonable structure, adapted to the repository's established conventions:

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   ├── register/
│   │   ├── forgot-password/
│   │   ├── reset-password/
│   │   └── verify-email/
│   └── api/
│       └── auth/
│           └── [...all]/
├── components/
│   └── auth/                # Client-facing auth and account UI
├── lib/
│   └── auth-schemas.ts      # Client-safe Zod schemas
└── server/
    ├── auth/
    │   ├── index.ts
    │   └── ...
    └── db/
```

Keep Better Auth in `src/server/auth/`, interactive UI in `src/components/auth/`, and shared schemas in `src/lib/`. Do not create a top-level `src/features/` directory or empty folders/files.

Requirements:

- Configure Better Auth with the existing Drizzle database instance and actual schema exports.
- Configure the PostgreSQL provider/adapter correctly.
- Set the canonical application base URL from validated server environment configuration.
- Use a strong secret from environment configuration.
- Configure trusted origins explicitly.
- Configure secure cookie behavior for production HTTPS.
- Use `httpOnly`, appropriate `sameSite`, and secure settings according to Better Auth's supported configuration.
- Do not weaken cookie security to make local development work.
- Do not expose the auth instance, secret, or database client to client bundles.
- Keep server-only configuration in server-only modules.
- Use the official Next.js catch-all Route Handler integration recommended by Better Auth.
- Ensure the handler supports the HTTP methods required by Better Auth.
- Do not duplicate Better Auth endpoints with custom Route Handlers.

Do not add a custom JWT layer or manually parse/verify Better Auth session cookies.

## 7. Environment Variables & Secrets

Update `.env.example` with all required authentication-related variables.

At minimum, account for:

- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL` or the canonical base URL variable supported by the selected Better Auth setup.
- Email-provider credentials and sender configuration required by the selected delivery integration.

Reuse an existing canonical app URL variable if the project already has one. Avoid duplicate variables representing the same setting.

Requirements:

- Generate a cryptographically strong Better Auth secret.
- Document how to generate it locally.
- Never commit real secrets.
- Never print secrets in logs or reports.
- Never expose auth secrets or provider credentials through `NEXT_PUBLIC_` variables.
- Validate required environment variables on the server.
- Fail with clear, actionable errors when required production configuration is missing.
- Do not silently use insecure production defaults.
- Local-development behavior must be explicit and documented.

Do not replace or weaken the existing environment validation system.

## 8. Authentication Database Schema

Use Better Auth's supported Drizzle schema conventions for the selected version.

Expected core tables:

- `user`
- `session`
- `account`
- `verification`

Requirements:

- Reuse the existing `user` table when compatible.
- Reuse existing session/account/verification tables if already present and compatible.
- Add only required missing columns, indexes, or tables.
- Follow Better Auth's documented field names, column mappings, and constraints.
- Ensure session tokens and account identifiers have appropriate uniqueness.
- Ensure required foreign keys point to the correct user table.
- Preserve workspace foreign-key relationships.
- Define deletion behavior deliberately.
- Do not store plaintext passwords or verification/reset tokens.
- Do not invent extra auth tables unless required by the selected supported Better Auth configuration.

If a migration is required:

1. Generate it through Drizzle Kit.
2. Review the generated SQL.
3. Verify it is additive and safe for existing data.
4. Apply it only to the known local development database.
5. Verify the resulting schema.

Never use `drizzle-kit push` as the normal migration workflow.

## 9. Email Delivery

Email verification and password reset require a real delivery path.

Use the provider already selected by the repository, if one exists. Otherwise, choose a simple provider integration consistent with `PLAN.md` (for example, Resend) after verifying its current supported SDK and API.

Requirements:

- Implement the email delivery callbacks through Better Auth's supported configuration.
- Send verification emails.
- Send password-reset emails.
- Use a consistent sender identity configured through environment variables.
- Keep email templates concise, branded for FormFlow, and accessible.
- Include the correct verification/reset URL generated by Better Auth.
- Never construct token URLs manually if Better Auth provides the URL.
- Never log raw tokens, full verification URLs, passwords, or sensitive user data.
- Handle provider errors safely and avoid falsely reporting that an email was sent.
- Keep provider integration isolated in a small, clearly named server-side module if separation is useful.

### Development Mode

Provide a safe local development strategy:

- Prefer a local email testing sink or a documented provider sandbox.
- If a development-only console logger is used, ensure it cannot be enabled in production.
- Avoid printing raw authentication tokens or reset links to ordinary application logs.
- Do not make production email delivery silently optional.

Document required setup and how to test verification and reset flows.

Do not build a general-purpose notification platform in this MVP.

## 10. Authentication Features

### 10.1 Registration

Implement an accessible registration page with:

- Full name.
- Email.
- Password.
- Password confirmation.

Requirements:

- Validate on the client for usability and on the server through Better Auth.
- Use the project's existing React Hook Form + Zod conventions where applicable.
- Enforce a reasonable password policy aligned with Better Auth capabilities.
- Normalize email consistently where supported.
- Prevent duplicate account creation through database uniqueness and Better Auth behavior.
- Display safe, useful error messages.
- Do not reveal whether arbitrary email addresses are registered through sensitive recovery endpoints.
- Trigger email verification according to the configured Better Auth flow.
- Do not automatically grant a workspace role or create a workspace in this MVP; workspace onboarding belongs to MVP-04.

### 10.2 Login

Implement email/password login.

Requirements:

- Validate email and password.
- Use Better Auth's client integration.
- Handle invalid credentials with a safe generic message.
- Handle unverified-email behavior according to the configured verification policy.
- Provide a link to registration.
- Provide a link to forgot password.
- Prevent accidental duplicate submissions.
- Provide clear loading, success, and error states.
- Do not store passwords or session tokens in localStorage, sessionStorage, or custom client state.

### 10.3 Logout

Implement logout using Better Auth.

Requirements:

- Revoke the current session through Better Auth.
- Clear the session using the supported client/server API.
- Redirect to the public login or landing page.
- Ensure protected pages cannot continue using a stale client-side auth state.

### 10.4 Email Verification

Implement the verification flow.

Requirements:

- Send verification email after registration according to Better Auth configuration.
- Provide a verification landing/status page.
- Handle valid, expired, and invalid verification links safely.
- Provide a way to request another verification email where supported.
- Apply rate limiting.
- Do not expose verification tokens in UI, logs, analytics, or error messages.
- Do not mark email as verified through client-supplied values.

### 10.5 Forgot Password

Implement a forgot-password page that accepts an email address.

Requirements:

- Use Better Auth's supported password-reset request flow.
- Return a generic success response/message that does not reveal account existence.
- Apply rate limiting.
- Send the reset email through the configured provider.
- Avoid logging tokens or reset links.

### 10.6 Reset Password

Implement the password-reset page.

Requirements:

- Validate the new password and confirmation.
- Use Better Auth's official reset flow.
- Handle expired, invalid, or already-used tokens.
- Display safe success and failure states.
- Do not implement password hashing manually.
- Ensure the user can return to login after a successful reset.
- Revoke existing sessions after password reset if supported and configured appropriately; document actual behavior.

### 10.7 Session Management

Implement basic session awareness and management using Better Auth's supported APIs.

Requirements:

- Retrieve the current session on the server.
- Display the current authenticated user where appropriate.
- Where supported, show active sessions and allow revoking other sessions.
- Never expose raw session tokens.
- Do not trust user IDs or session identifiers supplied by the client without server-side verification.
- Ensure session expiration and revocation are respected by protected server requests.

If the selected Better Auth version does not support a requested session-listing operation directly, document the limitation and do not query internal token data through unsafe custom SQL.

## 11. Account Profile Management

Implement a minimal authenticated account settings page.

Support:

- Viewing the current user's name, email, and profile image.
- Updating the user's display name.
- Updating the profile image URL only if the project has a safe, validated URL-based profile-image strategy.
- Changing password through Better Auth's supported API.
- Displaying email verification status.
- Explicitly defer account deletion until workspace ownership rules exist.

Requirements:

- Derive the current user from the verified server session.
- Never accept a client-supplied user ID as the identity to update.
- Validate all user-editable fields with Zod.
- Use Better Auth's supported user/account APIs.
- Do not permit arbitrary updates to protected fields such as `emailVerified`, roles, IDs, or timestamps.
- Email-address changes must follow a secure verification process supported by Better Auth; if not safely supported, defer email change and document it.
- Profile image URLs must be validated and must not permit unsafe schemes.
- Use clear success and error states.

### Account Deletion

Do not implement an account deletion endpoint or destructive UI in MVP-03. The MVP-02 `workspaces.owner_id` foreign key uses `ON DELETE RESTRICT`, and workspace ownership transfer/deletion rules belong to MVP-04. Show a clear deferred state in account settings and document the dependency. Do not enable Better Auth user deletion.

## 12. Protected Routes & Server-Side Session Validation

Protect authenticated application areas using server-side session validation.

Requirements:

- Identify the authenticated route groups that exist in the current repository.
- Establish a minimal protected account/settings area if needed.
- Use the Better Auth server API to retrieve and validate sessions.
- Use a reusable server-side session helper where it meaningfully reduces duplication.
- Redirect unauthenticated users to the login page.
- Redirect authenticated users away from login/register pages where appropriate.
- Ensure Server Actions and Route Handlers independently verify authentication before performing protected operations.
- Never rely only on client-side route guards or hidden UI.
- Never trust a user ID supplied by the browser.
- Return appropriate unauthorized responses from protected API routes.

### Important Boundary: Authentication vs Authorization

MVP-03 establishes **who the user is**.

MVP-04 establishes **what the user can access and do within a workspace**.

Therefore:

- Do not implement workspace roles or permissions.
- Do not implement workspace membership checks.
- Do not implement workspace ownership workflows.
- Do not treat authentication as proof of access to a particular workspace.
- Do not add speculative authorization middleware for future workspace roles.

## 13. UI & UX Requirements

Build a clean, consistent authentication experience using the existing design system.

Pages should include:

- `/login`
- `/register`
- `/forgot-password`
- `/reset-password`
- `/verify-email` or the Better Auth-compatible verification landing route.
- An authenticated account/settings route.

Use the existing app route-group conventions; route groups must not alter the public URL paths.

Requirements:

- Responsive layouts.
- Accessible labels and input associations.
- Keyboard navigation.
- Visible focus states.
- Appropriate autocomplete attributes.
- Password visibility toggle if consistent with existing UI.
- Loading and disabled states.
- Inline field validation.
- Clear form-level errors.
- No fake authentication success.
- No hardcoded user data.
- No unnecessary dashboard implementation; dashboard shell belongs to MVP-05.

Use existing shadcn/ui components where available. Do not duplicate components or introduce a second UI system.

## 14. Client Integration

Use the official Better Auth client integration for the selected version.

Requirements:

- Create one shared client instance in the appropriate client-safe module.
- Use only APIs supported by the installed Better Auth version.
- Keep server-only configuration out of client modules.
- Avoid custom token storage.
- Avoid manually setting authentication cookies.
- Avoid duplicating session state in Zustand or localStorage.
- Use the official session hooks/utilities where appropriate.
- Keep client components limited to interactive UI.
- Prefer server components for initial authenticated state and server-side redirects.

Do not create a generic authentication SDK wrapper around Better Auth.

## 15. Rate Limiting & Abuse Protection

Authentication endpoints are sensitive.

Requirements:

- Enable and configure Better Auth's supported rate-limiting capabilities.
- Verify the actual behavior and default limits for the selected version.
- Apply appropriate protection to login, registration, password-reset, and email-verification resend flows.
- Avoid overly aggressive limits that make normal use impossible.
- Do not implement an in-memory rate limiter that is presented as production-safe across multiple processes.
- If distributed rate limiting requires Redis or another service not currently configured, document the limitation and provide a safe initial configuration appropriate to the current deployment model.
- Do not add Redis solely for this MVP unless required by a verified security need and approved by the project owner.

## 16. Error Handling & Observability

Requirements:

- Convert known Better Auth errors into safe, user-friendly messages.
- Do not expose stack traces, SQL errors, secrets, tokens, or provider internals.
- Log unexpected server-side failures without sensitive payloads.
- Do not log passwords, raw session tokens, reset tokens, verification tokens, or full sensitive URLs.
- Keep error handling consistent with existing project conventions.
- Do not silently swallow failed email delivery or failed auth operations.

## 17. Testing Strategy

Use Vitest and add Playwright for browser-level coverage. Do not introduce another test framework.

### Unit / Configuration Tests

Test relevant behavior such as:

- Auth environment validation.
- Trusted-origin and URL configuration.
- Safe mapping of Better Auth errors to UI messages.
- Zod schemas for registration, login, profile updates, and password forms.
- Server-only boundaries where practical.

### Integration Tests

Use an isolated test PostgreSQL database and the actual Better Auth/Drizzle integration where practical.

Test:

- User registration.
- Duplicate email rejection.
- Login with valid credentials.
- Login with invalid credentials.
- Session creation and retrieval.
- Logout and session revocation.
- Email verification behavior.
- Expired/invalid verification token handling.
- Forgot-password response does not reveal account existence.
- Password reset with valid and invalid/expired token.
- Profile update for the authenticated user.
- Unauthenticated profile access rejection.
- Session revocation behavior.
- Rate limiting behavior where it can be tested reliably.

Use a deterministic test email adapter or provider sandbox. Do not send real emails to arbitrary addresses during automated tests.

Never run tests against production or an unknown database.

### End-to-End Tests

Add Playwright coverage for the main user journeys, using the repository's established conventions:

1. Registration form validation.
2. Successful registration through a test email flow.
3. Email verification.
4. Login.
5. Protected route redirect for an unauthenticated user.
6. Access to the account settings page after login.
7. Logout and subsequent protected-route rejection.
8. Forgot-password and reset-password flow where test infrastructure permits.

Do not make E2E tests dependent on a real external email service.

If external infrastructure is unavailable, clearly report blocked tests and the exact reason. Do not claim unexecuted tests passed.

## 18. Agent Orchestration

The Orchestrator owns architecture, integration, and final verification.

If multiple agents are available, delegate independent work:

### Task A — Auth & Database Compatibility Audit

- Inspect MVP-02 schema and migration history.
- Verify Better Auth compatibility.
- Review official Better Auth documentation for the installed version.
- Report required schema changes before implementation.
- Do not edit shared schema files without explicit ownership.

### Task B — Better Auth Server Integration

- Add Better Auth dependency and server configuration.
- Integrate the Drizzle adapter.
- Configure the catch-all Route Handler.
- Configure trusted origins, cookies, and server environment.
- Own auth server configuration files.

### Task C — Authentication UI

- Build login, registration, verification, forgot-password, and reset-password pages.
- Use existing UI components and form conventions.
- Do not modify Better Auth server configuration or database migrations.

### Task D — Account Settings & Session UI

- Build account profile and session-management UI using supported APIs.
- Respect the account deletion safety constraints.
- Do not implement workspace authorization.

### Task E — Testing & Security Review

- Add unit, integration, and E2E tests.
- Review authentication boundaries, secrets, cookies, rate limits, and sensitive logging.
- Report findings to the Orchestrator.

### Integration & Ownership

- Only one agent may own `package.json` and the lockfile at a time.
- Only one agent may own auth schema/migration generation at a time.
- Avoid concurrent edits to shared layouts, route handlers, or auth configuration.
- The Orchestrator must review all Better Auth configuration and migration SQL.
- Subagents must not independently choose a different auth architecture.
- If agents are unavailable, execute sequentially.

## 19. Acceptance Criteria

### Authentication Core

- [ ] Better Auth is installed and configured using verified current APIs.
- [ ] Better Auth uses the existing Drizzle/PostgreSQL database.
- [ ] Auth catch-all Route Handler is configured correctly.
- [ ] Registration works.
- [ ] Email/password login works.
- [ ] Logout works.
- [ ] Email verification works.
- [ ] Forgot-password flow works.
- [ ] Password-reset flow works.
- [ ] Session retrieval and validation work server-side.
- [ ] Session revocation works.
- [ ] No custom JWT/session/password implementation was introduced.

### Account Management

- [ ] Authenticated user can view their profile.
- [ ] User can safely update their display name.
- [ ] Email verification status is displayed.
- [ ] Password change is available through supported Better Auth functionality, or the limitation is documented.
- [ ] Active-session management is implemented where supported, or the limitation is documented.
- [ ] Account deletion is explicitly deferred pending MVP-04 workspace ownership rules.

### Security

- [ ] Private account routes are protected server-side.
- [ ] Protected Server Actions and Route Handlers validate the session.
- [ ] Client-supplied user IDs are never trusted for identity.
- [ ] Cookies and trusted origins are configured securely.
- [ ] Auth secrets are server-only.
- [ ] Passwords and tokens are never logged or stored in browser storage.
- [ ] Rate limiting is configured for sensitive auth flows.
- [ ] Auth error messages do not leak account existence or internal details.
- [ ] Workspace authorization is not incorrectly implemented in this MVP.

### Quality

- [ ] Database migrations are safe and applied to the intended local/test database.
- [ ] TypeScript typecheck passes.
- [ ] Oxlint passes.
- [ ] Prettier check passes.
- [ ] Existing Vitest tests pass.
- [ ] New authentication tests pass.
- [ ] Relevant Playwright tests pass.
- [ ] Production build succeeds.
- [ ] README and environment documentation are accurate.

## 20. Verification Workflow

Use the actual scripts and conventions configured in the repository.

The workflow will be similar to:

```bash
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Run relevant Playwright tests using the existing scripts.

Before applying any migration:

1. Confirm the target database host and database name.
2. Confirm it is a local development or isolated test database.
3. Review the generated SQL.
4. Ensure the migration is additive and preserves existing data.
5. Never run migrations against production or an unknown database.

Verify the following manually or through automated tests:

- Registration and verification.
- Login and logout.
- Password recovery.
- Protected route behavior.
- Server-side session validation.
- Account profile updates.
- Session revocation.
- Rate-limiting configuration.
- No sensitive values in logs or client bundles.

If a check fails:

1. Identify the root cause.
2. Fix issues introduced by this implementation.
3. Re-run the relevant checks.
4. Re-run dependent checks.

Do not weaken existing checks, hide failures, or misrepresent results.

## 21. Out of Scope

Do not implement:

- Workspace creation or onboarding.
- Workspace switching.
- Workspace membership management.
- Workspace invitations.
- Workspace roles or permissions.
- Workspace-level authorization.
- Dashboard UI or application shell beyond minimal auth/account routes.
- Forms CRUD or Form Builder.
- Public form rendering or submissions.
- Analytics.
- File upload/storage.
- Team collaboration.
- Billing, subscriptions, or payments.
- Google OAuth unless explicitly approved as part of this milestone after the core email/password flows are complete.
- Redis or distributed infrastructure without an approved requirement.
- Production deployment.

These belong to later MVPs.

## 22. Final Review

Before marking MVP-03 complete:

- Review all changed files.
- Review Better Auth configuration against the selected version's official documentation.
- Review all generated migration SQL.
- Verify that MVP-02 data and migration history remain intact.
- Verify server-only boundaries.
- Verify secure cookie and trusted-origin settings.
- Verify email delivery behavior in development and production configurations.
- Verify that no passwords, secrets, tokens, or sensitive URLs are logged.
- Verify all protected operations derive identity from a verified server session.
- Verify no workspace authorization logic has leaked into this milestone.
- Verify no later MVP has been started.

## 23. Final Delivery Report

Provide a structured final report.

### A. Documentation & Compatibility Review

- List the documentation files reviewed.
- State the Better Auth version used.
- Link or identify the official documentation references consulted.
- Explain how the implementation maps to the existing Drizzle schema.

### B. Implementation Summary

Summarize the server configuration, auth endpoints, UI flows, account settings, and session handling.

### C. Database Changes

List new migrations, tables/columns/indexes changed, and confirm that existing data was preserved.

### D. Authentication Flows

Report the actual verification status of:

- Registration.
- Login.
- Logout.
- Email verification.
- Forgot password.
- Password reset.
- Protected routes.
- Account profile update.
- Password change.
- Session listing/revocation.
- Account deletion or its documented deferral.

### E. Security Review

Explain:

- Cookie and trusted-origin configuration.
- Secret management.
- Server-side session validation.
- Rate limiting.
- Sensitive-data logging protections.
- Account-enumeration protections.
- Any remaining security limitations.

### F. Files Changed

List important created and modified files with their responsibilities.

### G. Verification Results

Use this table:

| Check | Result | Notes |
|---|---|---|
| Dependency installation | PASS / FAIL / BLOCKED | |
| Database migration generation | PASS / FAIL / BLOCKED | |
| Database migration application | PASS / FAIL / BLOCKED | |
| Registration integration test | PASS / FAIL / BLOCKED | |
| Login/logout integration tests | PASS / FAIL / BLOCKED | |
| Email verification test | PASS / FAIL / BLOCKED | |
| Password reset test | PASS / FAIL / BLOCKED | |
| Session validation/revocation tests | PASS / FAIL / BLOCKED | |
| Account settings tests | PASS / FAIL / BLOCKED | |
| Playwright E2E | PASS / FAIL / BLOCKED | |
| TypeScript | PASS / FAIL / BLOCKED | |
| Oxlint | PASS / FAIL / BLOCKED | |
| Prettier | PASS / FAIL / BLOCKED | |
| Vitest | PASS / FAIL / BLOCKED | |
| Production build | PASS / FAIL / BLOCKED | |

Use honest results. Mark checks as PASS only if they were actually executed successfully.

### H. Deferred Items & Risks

List anything intentionally deferred, any external provider setup still required, and any remaining security limitations.

### I. MVP-04 Readiness

Explain whether authentication is ready for MVP-04 Workspace Management & Authorization.

Confirm that the implementation exposes a reliable server-side way to identify the authenticated user without implementing workspace permissions prematurely.

**Stop after completing MVP-03 and delivering the final report. Do not start MVP-04 automatically. Wait for explicit approval.**

---

**End of MVP-03.**

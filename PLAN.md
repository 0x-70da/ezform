# FormFlow

## Master Product & Engineering Plan

**Document Type:** Product Requirements + Technical Architecture + Development Strategy  
**Project Type:** Multi-tenant SaaS / Online Form Builder  
**Product Reference:** Typeform, Tally, Fillout, Jotform  
**Architecture:** Modular Monolith  
**Status:** Planning  
**Primary Goal:** Build a scalable, modern, interactive form-building platform.

---

# 1. Product Overview

## 1.1 Product Vision

FormFlow is a SaaS platform that allows individuals, teams, and businesses to create, customize, publish, distribute, and analyze interactive online forms, surveys, questionnaires, and data collection experiences.

The platform should provide two main experiences:

1. **Form Creation Experience:** A powerful visual editor that allows users to create forms using different question types, configure settings, customize appearance, and define conditional logic.
2. **Form Completion Experience:** A fast, responsive, and accessible interface that allows respondents to complete forms through conversational or classic layouts.

The platform should combine the simplicity of Typeform, the flexibility of Tally, and the advanced form-management capabilities of modern SaaS products.

## 1.2 Core Product Principles

- User-friendly form creation.
- Powerful customization without unnecessary complexity.
- Separation between form structure and rendering.
- Reliable response collection.
- Responsive and accessible interfaces.
- Secure multi-tenant architecture.
- Extensible question types.
- Schema-driven form configuration.
- Strong validation on both client and server.
- Scalable analytics and response processing.
- API-first integration capabilities.
- Gradual introduction of premium and AI-powered features.

## 1.3 Target Users

### Individuals

People who need forms for personal projects, surveys, registrations, and data collection.

### Small Businesses

Businesses that need customer feedback, lead generation, contact forms, and service requests.

### Marketing Teams

Teams that need lead generation forms, campaign surveys, customer research, and conversion tracking.

### Product Teams

Teams that need user feedback, product research, satisfaction surveys, and onboarding questionnaires.

### Developers

Developers who need embeddable forms, APIs, webhooks, and programmatic response access.

---

# 2. Product Scope

The platform will be developed incrementally.

## 2.1 Core Capabilities

1. User authentication and account management.
2. Workspace management.
3. Form creation and management.
4. Visual form builder.
5. Question management.
6. Form themes and customization.
7. Conversational form rendering.
8. Classic form rendering.
9. Form preview.
10. Form publishing and sharing.
11. Public response submission.
12. Response management.
13. Basic analytics.
14. Conditional logic.
15. File uploads.
16. Form templates.
17. Team collaboration.
18. Subscription management.
19. Notifications.
20. Integrations and webhooks.
21. AI-assisted form creation.
22. Platform administration.

## 2.2 Product Priorities

### P0 — Essential

Features required for a functional first release.

- Authentication.
- Workspace.
- Forms CRUD.
- Question CRUD.
- Form builder.
- Basic question types.
- Form preview.
- Public form renderer.
- Form publishing.
- Response collection.
- Response management.
- CSV export.
- Basic security.

### P1 — Important

Features that make the product competitive.

- Conditional logic.
- Multiple form layouts.
- Advanced themes.
- Advanced validation.
- File uploads.
- Form analytics.
- Response filtering.
- Form templates.
- Autosave and draft recovery.

### P2 — SaaS Expansion

Features required for commercial growth.

- Subscription plans.
- Usage limits.
- Team collaboration.
- Advanced permissions.
- Custom branding.
- Notifications.
- Integrations.
- Webhooks.
- Public API.

### P3 — Advanced

Features for future releases.

- AI form generation.
- AI response analysis.
- Advanced analytics.
- Custom domains.
- A/B testing.
- Advanced automation.
- Advanced reporting.

---

# 3. User Roles & Permissions

The platform must distinguish between platform-level roles and workspace-level roles.

## 3.1 Platform Roles

- `USER`: Normal registered account.
- `SUPER_ADMIN`: Platform administration access.

Platform administrators should have access to a separate administration interface.

## 3.2 Workspace Roles

- `OWNER`: Full workspace control, including ownership transfer and deletion.
- `ADMIN`: Workspace administration, members, forms, and settings.
- `EDITOR`: Create and edit forms and manage responses.
- `VIEWER`: Read-only access to permitted workspace resources.

## 3.3 Permission Rules

- Every workspace resource must belong to a workspace.
- Every protected resource must be checked against the current user's workspace membership.
- A user must never access another workspace's resources by changing an ID in a URL or API request.
- Workspace membership must be checked server-side.
- UI visibility is not an authorization mechanism.
- Public respondents must not have access to private workspace resources.
- Only authorized roles can publish, delete, or modify forms.
- Workspace ownership must not be accidentally removed.

---

# 4. Authentication & Account Management

## 4.1 Authentication Features

- Registration.
- Login.
- Logout.
- Email verification.
- Forgot password.
- Password reset.
- Session management.
- Google OAuth (future or optional initial implementation).
- Account profile management.

## 4.2 Account Settings

- Full name.
- Profile image.
- Email address.
- Password management.
- Account deletion.
- Active sessions management where supported.

## 4.3 Authentication Requirements

- Use Better Auth.
- Protect private dashboard routes.
- Validate authentication on the server.
- Enforce authorization independently from authentication.
- Never trust user IDs supplied by the client.
- Use secure session and cookie configurations.
- Add appropriate rate limiting to authentication endpoints.

---

# 5. Workspace Management

A workspace is the primary organizational boundary for user-generated content.

## 5.1 Workspace Features

- Create workspace.
- Update workspace name.
- Update workspace logo.
- View workspace information.
- Switch between workspaces.
- Invite members (introduced in MVP-04).
- Remove members.
- Change member roles.
- Delete workspace.
- Transfer ownership.

## 5.2 Workspace Data

Each workspace should contain:

- Name.
- Slug.
- Logo URL.
- Owner.
- Members.
- Forms.
- Workspace settings.
- Subscription information (future).

## 5.3 Initial Workspace Behavior

During registration, create a default workspace automatically.

The initial user becomes its owner.

Users may belong to multiple workspaces through MVP-04 invitations; owners may manage multiple workspaces.

---

# 6. Form Management

## 6.1 Form Lifecycle

Forms must support these statuses:

- `DRAFT`: Not publicly available.
- `PUBLISHED`: Available for respondents.
- `CLOSED`: Published previously but no longer accepting responses.
- `ARCHIVED`: Hidden from normal active form listings.

The status transitions must be validated on the server.

## 6.2 Form Features

- Create form.
- Edit form.
- Duplicate form.
- Delete form.
- Archive form.
- Publish form.
- Close form.
- Reopen form.
- Preview form.
- Search forms.
- Filter by status.
- Sort by creation date or update date.
- Update form title.
- Update form description.
- Configure form slug.
- Configure form language.
- Configure form layout.
- Configure form settings.

## 6.3 Form Metadata

A form should contain:

- ID.
- Workspace ID.
- Title.
- Description.
- Slug.
- Status.
- Layout.
- Theme configuration.
- Form settings.
- Welcome screen configuration.
- Thank-you screen configuration.
- Published version reference.
- Created by.
- Created at.
- Updated at.
- Published at.

## 6.4 Form Publishing Rules

- Draft forms cannot receive public submissions.
- Only authorized workspace members can publish forms.
- Published forms must have a valid structure.
- Published forms must have a valid public slug.
- Closed forms must reject new submissions.
- Archived forms must not be publicly accessible.
- Changes to a published form should not silently corrupt existing responses.
- Publishing should create an immutable snapshot of the form definition.
- New edits should not affect respondents until a new version is published.

---

# 7. Form Builder

The Form Builder is the central product feature.

It must be implemented as a reusable editor that manipulates a structured form definition.

## 7.1 Builder Layout

The interface should have three main sections.

### Left Sidebar

Contains:

- Available question types.
- Add question actions.
- Form structure.
- Question list.
- Question reordering.
- Section management (future).

### Main Editor

Contains:

- Selected question editor.
- Question title.
- Description.
- Question content.
- Options.
- Question preview.
- Inline editing.

### Right Sidebar

Contains contextual settings:

- Question settings.
- Validation.
- Required state.
- Placeholder.
- Layout.
- Appearance.
- Logic configuration.
- Advanced options.

## 7.2 Builder Actions

- Add question.
- Select question.
- Edit question.
- Delete question.
- Duplicate question.
- Reorder questions.
- Change question type.
- Configure options.
- Mark required.
- Configure validation.
- Configure conditional logic.
- Undo.
- Redo.
- Preview.
- Save draft.
- Publish.

## 7.3 Drag & Drop

Use dnd-kit for question reordering.

Requirements:

- Reordering must update the underlying form structure.
- Question IDs must remain stable.
- Reordering must not recreate question identities.
- Keyboard-accessible alternatives must be available.
- Drag interactions must work on supported touch devices.
- The editor must provide visual feedback during dragging.

## 7.4 Editor State Management

Use Zustand for complex client-side builder state.

The editor should support:

- Current form definition.
- Selected question ID.
- Active editing panel.
- Undo history.
- Redo history.
- Unsaved changes.
- Saving status.
- Preview state.

Use immutable state updates.

Avoid storing duplicated representations of the same form data.

## 7.5 Autosave

The builder must save changes without requiring the user to manually click Save.

Requirements:

- Debounced autosave.
- Saving indicator.
- Saved indicator.
- Error indicator.
- Retry mechanism.
- Unsaved changes detection.
- Conflict detection.
- Recovery from temporary network failure.

Use server-side versioning or optimistic concurrency to prevent accidental overwriting of newer changes.

Autosave should update the draft definition, not the published snapshot.

---

# 8. Question Types

Question types should be implemented through a registry-based architecture.

Each question type must define:

- Unique type identifier.
- Display name.
- Description.
- Default configuration.
- Configuration validation schema.
- Builder editor component.
- Respondent renderer component.
- Answer validation logic.
- Default analytics behavior.

## 8.1 Initial Question Types

### Text Questions

1. `SHORT_TEXT`
   - Single-line text.
   - Placeholder.
   - Min length.
   - Max length.

2. `LONG_TEXT`
   - Multi-line text.
   - Placeholder.
   - Min length.
   - Max length.

### Choice Questions

3. `MULTIPLE_CHOICE`
   - Select one option.
   - Custom options.
   - Optional images.
   - Other option (future).

4. `CHECKBOXES`
   - Select multiple options.
   - Min selections.
   - Max selections.

5. `DROPDOWN`
   - Select one option from a dropdown.

### Input Questions

6. `EMAIL`
   - Email validation.

7. `NUMBER`
   - Minimum.
   - Maximum.
   - Integer or decimal configuration.

8. `PHONE`
   - Phone input.
   - Country code support (future).

9. `URL`
   - Valid URL validation.

10. `DATE`
    - Date selection.
    - Min date.
    - Max date.

### Rating Questions

11. `RATING`
    - Numeric or star rating.
    - Configurable scale.

12. `OPINION_SCALE`
    - Configurable minimum and maximum.
    - Optional endpoint labels.

13. `YES_NO`
    - Yes / No answer.

## 8.2 Future Question Types

- FILE_UPLOAD.
- SIGNATURE.
- PAYMENT.
- NPS.
- MATRIX.
- RANKING.
- IMAGE_CHOICE.
- TIME.
- DATE_RANGE.
- ADDRESS.
- SECTION_BREAK.
- WELCOME_SCREEN.
- STATEMENT.
- CONTACT_INFORMATION.

These types should be added without changing the fundamental form engine architecture.

## 8.3 Common Question Properties

Each question should support relevant properties from the following list:

- `id`.
- `type`.
- `title`.
- `description`.
- `required`.
- `placeholder`.
- `defaultValue`.
- `position`.
- `config`.
- `validation`.
- `logicRules`.
- `createdAt`.
- `updatedAt`.

Not every property needs to be exposed for every question type.

## 8.4 Question Options

Choice-based questions should support:

- Add option.
- Edit option.
- Delete option.
- Reorder options.
- Option label.
- Stable option value.
- Optional image.
- Other option support (future).
- Randomize options (future).

Option values must remain stable when labels change so historical responses remain interpretable.

---

# 9. Form Rendering Engine

The renderer must be completely independent of the Form Builder.

The Builder creates and edits the form definition.

The Renderer consumes a validated form definition and displays it to respondents.

## 9.1 Rendering Modes

### Conversational Mode

Inspired by Typeform.

- One question at a time.
- Full-screen or focused layout.
- Smooth transitions.
- Next and previous navigation.
- Keyboard navigation.
- Progress indicator.
- Enter-to-continue where appropriate.
- Welcome screen.
- Thank-you screen.

### Classic Mode

Inspired by Google Forms.

- Multiple questions in one page.
- Vertical question layout.
- Submit button.
- Inline validation.
- Optional sections.
- Responsive layout.

## 9.2 Renderer Requirements

- Mobile-first.
- Responsive.
- Accessible.
- Fast loading.
- SEO-friendly where appropriate.
- No dependency on dashboard components.
- No access to private builder state.
- Validated form definition before rendering.
- Correct handling of required fields.
- Correct answer validation.
- Clear error messages.
- Loading and submission states.
- Success and failure states.

## 9.3 Question Renderer Registry

Use a registry to map question types to renderer components.

Adding a new question type must not require rewriting the main renderer.

Unknown question types must fail safely and must never crash the entire form page.

---

# 10. Form Logic Engine

Conditional logic allows the form to change based on previous answers.

## 10.1 Supported Actions

- SHOW_QUESTION.
- HIDE_QUESTION.
- JUMP_TO_QUESTION.
- END_FORM.
- SHOW_ENDING (future).

## 10.2 Supported Operators

- EQUALS.
- NOT_EQUALS.
- CONTAINS.
- NOT_CONTAINS.
- IS_EMPTY.
- IS_NOT_EMPTY.
- GREATER_THAN.
- GREATER_THAN_OR_EQUAL.
- LESS_THAN.
- LESS_THAN_OR_EQUAL.

Operators must be restricted according to the question and answer types.

## 10.3 Logical Groups

Support:

- AND.
- OR.
- Multiple conditions.
- Nested condition groups (future).

## 10.4 Logic Rules

A logic rule should contain:

- ID.
- Source question ID.
- Conditions.
- Logical operator.
- Action.
- Target question ID where applicable.
- Execution priority.

## 10.5 Logic Engine Requirements

- Deterministic execution.
- Validate referenced question IDs.
- Prevent invalid navigation targets.
- Detect circular navigation.
- Prevent infinite loops.
- Define behavior for unanswered questions.
- Re-evaluate logic when answers change.
- Clear or invalidate answers to hidden questions according to configured form policy.
- Use the same logic semantics in preview and public rendering.

Logic evaluation must be implemented as a testable pure module, independent from React components.

---

# 11. Form Appearance & Themes

## 11.1 Theme Properties

- Primary color.
- Secondary color.
- Background color.
- Text color.
- Font family.
- Font size.
- Button style.
- Border radius.
- Input style.
- Background image.
- Logo.
- Progress bar style.

## 11.2 Theme Presets

Initial presets:

- Light.
- Dark.
- Minimal.
- Modern.
- Professional.

## 11.3 Layout Settings

- Conversational.
- Classic.
- Full screen.
- Centered layout.

## 11.4 Branding

- Workspace logo.
- Form logo.
- Custom brand colors.
- Custom fonts where supported.
- Remove platform branding (premium).
- Custom domain (future).

Theme configuration must be validated and sanitized.

Avoid arbitrary CSS injection in the initial product.

---

# 12. Form Settings & Publishing

## 12.1 General Settings

- Form title.
- Form description.
- Form language.
- Public slug.
- Form layout.
- Welcome screen.
- Thank-you screen.

## 12.2 Response Settings

- Accept responses.
- Maximum response count.
- Start date.
- End date.
- Password protection (future).
- Anonymous submissions.
- Limit one response per user (future).
- Allow response editing (future).

## 12.3 Public Sharing

- Public URL.
- Copy link.
- QR code.
- Social sharing metadata.
- Embed code.
- Inline embed.
- Full-page embed.
- Popup embed (future).

## 12.4 Publishing Validation

Before publishing, validate:

- Form title.
- Valid slug.
- At least one valid question unless explicitly designed as a welcome-only form.
- Valid question configurations.
- Valid logic references.
- Valid theme configuration.
- Valid publishing settings.

---

# 13. Response Collection Engine

The response engine is responsible for collecting and storing respondent answers.

## 13.1 Submission Lifecycle

A response may have these statuses:

- `IN_PROGRESS`.
- `COMPLETED`.
- `ABANDONED`.

Initial implementation should prioritize completed responses.

Partial-response collection should be added with clear consent and retention rules.

## 13.2 Submission Process

1. Respondent opens the public form.
2. Server loads the published form snapshot.
3. A response session is initialized when appropriate.
4. Respondent answers questions.
5. Client performs immediate validation.
6. Server validates the submitted payload again.
7. Server verifies the published form version.
8. Server checks response limits and form status.
9. Server stores the response.
10. Server returns submission confirmation.
11. Notifications or analytics jobs may be triggered asynchronously.

## 13.3 Response Properties

- Response ID.
- Form ID.
- Form version ID.
- Workspace ID.
- Status.
- Answers.
- Started at.
- Submitted at.
- Completion duration.
- Optional source metadata.
- Optional respondent metadata.

## 13.4 Answer Storage

Answers must support different value types.

Examples:

- Text: string.
- Number: number.
- Multiple choice: option value.
- Checkboxes: array of option values.
- Date: normalized date string.
- Rating: number.
- File: storage reference.

Do not assume every answer is a string.

## 13.5 Submission Security

- Never trust client-side validation alone.
- Verify the form is published and accepting responses.
- Verify all question IDs belong to the selected published form version.
- Reject unknown question IDs.
- Reject invalid answer types.
- Enforce required questions.
- Enforce choice options against the published definition.
- Enforce maximum response limits atomically.
- Apply rate limiting.
- Prevent duplicate submissions when applicable.
- Do not expose internal workspace data.
- Sanitize respondent metadata.
- Avoid collecting unnecessary personal information.

---

# 14. Responses Dashboard

## 14.1 Responses Table

Display:

- Response ID.
- Submission date.
- Submission status.
- Completion duration.
- Relevant respondent information where collected.
- Selected answer columns.

## 14.2 Filters

- Date range.
- Status.
- Question answer.
- Search.
- Completion state.

## 14.3 Response Details

Display:

- Full response.
- Question titles.
- Answers.
- Submission timestamp.
- Completion duration.
- Form version.
- Internal review status.

## 14.4 Response Actions

- View.
- Delete.
- Mark as reviewed.
- Export.
- Bulk delete (future).
- Internal notes (future).

Deleting a response must follow clear retention and audit policies.

---

# 15. Analytics

## 15.1 Initial Metrics

- Total form views.
- Total form starts.
- Total completed responses.
- Completion rate.
- Drop-off rate.
- Average completion time.
- Responses over time.

## 15.2 Question Analytics

- Answer distribution.
- Most selected options.
- Average numeric rating.
- Text answer summaries (future).
- Question-level drop-off (future).

## 15.3 Metric Definitions

Use consistent definitions:

- Views: Recorded public form page views.
- Starts: Distinct respondent sessions that begin answering.
- Completed responses: Successfully accepted submissions.
- Start rate: Starts / Views.
- Completion rate: Completed responses / Starts.
- Overall conversion: Completed responses / Views.
- Drop-off rate: 1 - Completion rate.

Avoid presenting misleading percentages when the denominator is zero or when the tracking data is incomplete.

## 15.4 Analytics Architecture

Start with database queries and appropriate indexes.

Use aggregated or precomputed statistics only when performance requires them.

Analytics events should be separated from response records.

---

# 16. Form Templates

## 16.1 Template Features

- Browse templates.
- Search templates.
- Filter by category.
- Preview template.
- Use template.
- Duplicate template into workspace.
- Create custom templates (future).

## 16.2 Initial Categories

- Customer Feedback.
- Contact Forms.
- Event Registration.
- Job Applications.
- Surveys.
- Lead Generation.
- Product Research.
- Customer Satisfaction.

Templates must use the same validated form definition as normal forms.

---

# 17. Notifications

## 17.1 Email Notifications

- Notify owner about new response.
- Send confirmation email to respondent when configured.
- Notify selected workspace members.
- Configurable notification settings.

## 17.2 Notification Requirements

- Use an email provider abstraction.
- Do not block response submission on email delivery.
- Use background processing for notification delivery when available.
- Handle provider failures.
- Prevent duplicate notifications where possible.
- Store delivery status for important events.

---

# 18. File Uploads

File upload should be implemented as a controlled storage feature.

## Requirements

- Supported file types.
- Maximum file size.
- Maximum number of files.
- Secure upload authorization.
- Unique object keys.
- Storage metadata.
- Signed upload URLs where supported.
- Signed download URLs for private files.
- File deletion.
- Malware scanning strategy for production.

Do not store uploaded file binaries directly in PostgreSQL.

Use S3-compatible object storage.

Uploaded files must not be publicly accessible by default.

---

# 19. Integrations & Developer Platform

## 19.1 Webhooks

Initial events:

- `form.published`.
- `form.closed`.
- `response.created`.
- `response.completed`.

Webhook requirements:

- Configurable endpoint.
- Secret signing.
- Signature verification.
- Retry policy.
- Delivery logs.
- Timeout handling.
- Duplicate delivery protection.
- Event versioning.

Webhook consumers must be prepared for duplicate delivery.

## 19.2 Public API

Future API capabilities:

- List forms.
- Retrieve form details.
- Create forms.
- Update forms.
- Retrieve responses.
- Export responses.
- Manage webhooks.

Use API keys with appropriate permissions, rotation, and revocation.

## 19.3 Embedding

Support:

- Inline embed.
- Responsive embed.
- Full-page embed.
- Popup embed.

The embed implementation must isolate the form renderer from the host page's CSS and JavaScript as much as practical.

---

# 20. AI Features

AI features must be optional and introduced after the core form engine is reliable.

## 20.1 AI Form Generator

User provides a natural language description.

Example:

"Create a customer satisfaction survey for an online clothing store."

AI generates:

- Form title.
- Description.
- Questions.
- Question types.
- Options.
- Required states.
- Suggested logic.

The generated definition must pass the same validation pipeline as manually created forms.

The AI must not publish forms automatically.

## 20.2 AI Question Improvement

- Improve question clarity.
- Remove ambiguity.
- Suggest answer options.
- Identify leading questions.
- Suggest more appropriate question types.

## 20.3 AI Response Insights

- Summarize text responses.
- Identify recurring themes.
- Detect sentiment.
- Highlight common complaints.
- Generate key insights.

AI-generated insights must be presented as interpretations, not guaranteed facts.

## 20.4 AI Architecture

- Use a provider abstraction.
- Keep API keys server-side.
- Apply usage limits.
- Handle provider errors.
- Validate generated JSON.
- Track usage.
- Avoid sending unnecessary personal data to AI providers.

---

# 21. Subscription & Billing

Commercialization should be introduced after the core product is stable.

## 21.1 Initial Plans

### Free

- Limited forms.
- Limited monthly responses.
- Basic question types.
- Basic analytics.
- Platform branding.

### Pro

- Increased response limits.
- Advanced question types.
- Conditional logic.
- Advanced themes.
- File uploads.
- Advanced analytics.
- Remove platform branding.

### Business

- Higher usage limits.
- Team collaboration.
- Advanced permissions.
- Integrations.
- Webhooks.
- Priority support.
- Advanced administration.

## 21.2 Usage Tracking

Track:

- Number of forms.
- Number of responses.
- File storage usage.
- Workspace members.
- AI requests.
- API usage.

## 21.3 Billing Requirements

- Subscription lifecycle.
- Plan changes.
- Renewal.
- Cancellation.
- Payment history.
- Failed payment handling.
- Usage enforcement.
- Grace periods where appropriate.

Payment state must be verified server-side using trusted provider events.

Do not rely on client-side payment success redirects.

---

# 22. Platform Administration

A separate administrative interface is required.

## Features

- User management.
- Workspace management.
- Form management.
- Abuse reports.
- Subscription overview.
- Usage statistics.
- Platform settings.
- System health.
- Audit logs.
- Support management (future).

Administrative access must be restricted to authorized platform administrators.

---

# 23. Technical Architecture

## 23.1 Architecture Style

Use a Modular Monolith.

Do not introduce microservices in the initial versions.

Benefits:

- Simpler deployment.
- Easier debugging.
- Shared TypeScript types.
- Strong module boundaries.
- Lower infrastructure complexity.
- Ability to extract services later if needed.

## 23.2 Technology Stack

### Frontend

- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- React Hook Form.
- Zod.
- dnd-kit.
- Zustand.
- TanStack Query when server-state caching and synchronization justify it.

### Backend

- Next.js Route Handlers and Server Actions where appropriate.
- TypeScript.
- Zod.
- Better Auth.
- Modular server-side services and queries.
- No separate Express server or tRPC layer in the initial architecture.

### Database

- PostgreSQL.
- Drizzle ORM.
- JSONB for validated dynamic configurations and answer values.

### Infrastructure

- Docker.
- S3-compatible object storage.
- Redis and BullMQ when background job requirements justify them.
- Email provider such as Resend.
- Stripe / Paymob for future billing.
- VPS deployment.

## 23.3 Single-Application Project Structure

Use one Next.js application at the repository root, managed with pnpm. The application follows a Modular Monolith architecture: frontend routes, server-side business modules, database access, and shared application code live in the same project while maintaining clear domain boundaries.

```text
formflow/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── (public)/
│   │   ├── api/                 # Next.js Route Handlers
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/              # Shared presentation components
│   ├── features/                # Domain-oriented UI and client logic
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── workspaces/
│   │   ├── forms/
│   │   ├── form-builder/
│   │   ├── form-renderer/
│   │   ├── responses/
│   │   ├── analytics/
│   │   └── settings/
│   ├── server/                  # Server-only application code
│   │   ├── modules/
│   │   ├── db/
│   │   ├── auth/
│   │   └── lib/
│   └── lib/                     # Framework-agnostic client-safe utilities
├── docs/
│   ├── architecture/
│   └── decisions/
├── mvp/
│   ├── MVP-01.md
│   ├── MVP-02-database.md
│   └── ...
├── .env.example
├── .gitignore
├── AGENTS.md
├── PLAN.md
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
└── next.config.ts
```

This is a suggested starting point, not a requirement to create every folder immediately. Keep the repository as one installable Next.js project with one root `package.json` and one lockfile. Do not create package workspaces or separate internal packages.

Only introduce modules and files when they have actual responsibilities. Avoid unnecessary repository-layer abstractions.

---

# 24. Backend Module Responsibilities

Each domain module should own its business logic.

Recommended module structure inside `src/server/modules/`:

```text
forms/
├── forms.service.ts
├── forms.queries.ts
├── forms.schemas.ts
└── forms.types.ts
```

HTTP endpoints are implemented as Next.js Route Handlers under `src/app/api/`. UI mutations may use Server Actions when appropriate.

Responsibilities:

- Route Handlers: HTTP endpoint definitions, request parsing, and response mapping.
- Server Actions: UI-oriented mutations invoked by the Next.js application.
- Services: Business rules and orchestration.
- Queries: Reusable database operations where needed.
- Schemas: Input validation.
- Types: Module-specific TypeScript types.

Do not create files without a clear purpose. Do not create a controller layer by default.

Do not put all business logic in Route Handlers, Server Actions, or React components.

Use database transactions for operations that must succeed or fail together.

---

# 25. Database Design

Use PostgreSQL with Drizzle ORM.

## 25.1 Core Tables

### Authentication

Managed primarily by Better Auth:

- user.
- session.
- account.
- verification.

Use Better Auth's current supported schema rather than inventing incompatible authentication tables.

### Workspace

`workspaces`

- id.
- name.
- slug.
- logo_url.
- owner_id.
- created_at.
- updated_at.

`workspace_members`

- id.
- workspace_id.
- user_id.
- role.
- joined_at.

### Forms

`forms`

- id.
- workspace_id.
- title.
- description.
- slug.
- status.
- layout.
- draft_definition.
- published_version_id.
- created_by.
- created_at.
- updated_at.
- published_at.

`form_versions`

- id.
- form_id.
- version_number.
- definition.
- published_at.
- created_at.

The published definition should be immutable.

### Questions

Question definitions can be embedded in the validated form definition initially.

A separate `questions` table is optional and should only be introduced when querying individual questions independently becomes necessary.

### Logic

Logic rules can initially be part of the form definition.

A separate `logic_rules` table is optional.

### Responses

`responses`

- id.
- form_id.
- form_version_id.
- workspace_id.
- status.
- answers.
- started_at.
- submitted_at.
- duration_seconds.
- source_metadata.
- created_at.

Answers should be stored as structured JSONB in the initial implementation.

A separate `response_answers` table can be introduced if reporting, filtering, and analytics requirements justify it.

### Analytics

`form_events`

- id.
- form_id.
- form_version_id.
- event_type.
- session_reference.
- metadata.
- created_at.

### Uploads

`uploads`

- id.
- workspace_id.
- form_id.
- response_id.
- storage_key.
- original_filename.
- mime_type.
- size_bytes.
- created_at.

### Billing (future)

- subscriptions.
- plans.
- usage_records.
- payment_events.

### Webhooks (future)

- webhook_endpoints.
- webhook_deliveries.

### Audit

- audit_logs.

## 25.2 Database Principles

- Use UUID or another consistent non-guessable identifier strategy.
- Use foreign keys.
- Define appropriate unique constraints.
- Add indexes for common access patterns.
- Use transactions for critical workflows.
- Use database constraints for data integrity.
- Use JSONB only where flexible structure is justified.
- Keep frequently filtered fields as regular columns.
- Define deletion and retention policies.
- Enforce workspace ownership at the application layer and consider PostgreSQL Row-Level Security as additional defense where appropriate.

## 25.3 Important Indexes

Examples:

- `forms.workspace_id`.
- `forms.workspace_id + forms.status`.
- `forms.slug` unique.
- `form_versions.form_id + version_number` unique.
- `responses.form_id + submitted_at`.
- `responses.workspace_id + submitted_at`.
- `workspace_members.workspace_id + user_id` unique.
- `form_events.form_id + created_at`.

---

# 26. Form Definition Contract

The form definition is the shared contract between Builder, Renderer, Validation, and Response Collection.

An illustrative structure:

```ts
type FormDefinition = {
  schemaVersion: number;

  settings: {
    layout: "conversational" | "classic";
    showProgress: boolean;
    allowBackNavigation: boolean;
  };

  theme: {
    preset: string;
    primaryColor: string;
    backgroundColor: string;
    textColor: string;
  };

  welcomeScreen?: {
    enabled: boolean;
    title: string;
    description?: string;
  };

  questions: QuestionDefinition[];

  thankYouScreen: {
    title: string;
    description?: string;
  };
};
```

A question:

```ts
type QuestionDefinition = {
  id: string;
  type: QuestionType;
  title: string;
  description?: string;
  required: boolean;
  config: Record<string, unknown>;
  validation?: Record<string, unknown>;
};
```

These are conceptual examples.

Production implementation must use discriminated unions and Zod schemas specific to each question type rather than relying on unrestricted `Record<string, unknown>`.

## 26.1 Schema Versioning

Every form definition must include a schema version.

The system must support future migrations when the definition structure changes.

Old published form versions must remain interpretable.

## 26.2 Published Snapshots

Publishing creates a snapshot of the current validated definition.

Responses must reference the exact form version they were submitted against.

This prevents later edits from changing the meaning of historical answers.

---

# 27. API Design

Use consistent REST conventions.

Example endpoints:

## Authentication

Handled by Better Auth.

## Workspaces

- `GET /api/workspaces`
- `POST /api/workspaces`
- `GET /api/workspaces/:workspaceId`
- `PATCH /api/workspaces/:workspaceId`
- `DELETE /api/workspaces/:workspaceId`

## Forms

- `GET /api/workspaces/:workspaceId/forms`
- `POST /api/workspaces/:workspaceId/forms`
- `GET /api/forms/:formId`
- `PATCH /api/forms/:formId`
- `DELETE /api/forms/:formId`
- `POST /api/forms/:formId/duplicate`
- `POST /api/forms/:formId/publish`
- `POST /api/forms/:formId/close`
- `POST /api/forms/:formId/archive`

## Public Forms

- `GET /api/public/forms/:slug`
- `POST /api/public/forms/:slug/responses`

Public endpoints must return only information required to render and submit the form.

Never expose internal workspace metadata, user information, draft definitions, or administrative fields.

## Responses

- `GET /api/forms/:formId/responses`
- `GET /api/responses/:responseId`
- `DELETE /api/responses/:responseId`
- `GET /api/forms/:formId/responses/export`

## Analytics

- `GET /api/forms/:formId/analytics/overview`
- `GET /api/forms/:formId/analytics/questions`

All endpoints must follow consistent error handling, validation, authorization, and pagination conventions.

---

# 28. Security Requirements

Security must be part of every MVP, not a final development phase.

## Authentication & Authorization

- Secure session handling.
- Server-side permission checks.
- Workspace isolation.
- Role-based permissions.
- Resource ownership verification.

## Input Security

- Zod validation.
- Output encoding.
- XSS prevention.
- SQL injection prevention through parameterized queries and ORM.
- Safe URL handling.
- Safe metadata handling.

## Public Form Security

- Rate limiting.
- Spam protection strategy.
- Submission limits.
- Payload size limits.
- Duplicate submission protection where applicable.
- Server-side answer validation.

## File Security

- File type validation.
- Size limits.
- Safe storage keys.
- Signed upload and download URLs.
- Private storage by default.

## Operational Security

- Environment secrets.
- Secure logging.
- No secrets in frontend bundles.
- Error handling without exposing stack traces.
- Dependency updates.
- Backup and restore procedures.

## Privacy

- Collect only necessary respondent data.
- Document retention policies.
- Provide deletion mechanisms.
- Avoid storing IP addresses or fingerprinting respondents without a justified purpose and appropriate disclosure.
- Consider applicable privacy regulations for the target market.

---

# 29. Performance & Reliability

## Performance

- Server-side pagination.
- Indexed database queries.
- Optimized public renderer.
- Lazy-loaded editor features where appropriate.
- Optimized images.
- Minimal public page JavaScript.
- Avoid unnecessary client-side fetching.
- Efficient form definition loading.

## Reliability

- Transactional response submission.
- Autosave retry.
- Graceful error states.
- Database backups.
- Job retries.
- Idempotent operations where necessary.
- Monitoring.
- Structured logging.

## Background Jobs

Introduce Redis and BullMQ when asynchronous workload requires them.

Potential jobs:

- Email delivery.
- CSV exports.
- AI processing.
- Webhook delivery.
- Scheduled form closure.
- Analytics aggregation.

Do not add Redis just to increase architectural complexity.

---

# 30. UI/UX Requirements

## Design Direction

- Modern SaaS dashboard.
- Clean and minimal interface.
- Professional typography.
- Consistent spacing.
- Clear visual hierarchy.
- Responsive layouts.
- Accessible controls.
- Dark and light themes.

## Main Dashboard

Display:

- Welcome message.
- Total forms.
- Total responses.
- Recent forms.
- Recent activity.
- Create form action.
- Quick access to templates.

## Forms Page

- Forms table or grid.
- Search.
- Filters.
- Sorting.
- Status indicators.
- Create form.
- Duplicate.
- Archive.
- Delete.

## Builder

- Clear three-panel layout.
- Contextual settings.
- Live preview.
- Drag-and-drop.
- Undo/redo.
- Autosave feedback.

## Public Renderer

- Focused experience.
- Minimal distractions.
- Fast navigation.
- Responsive controls.
- Clear progress.
- Accessible errors.

---

# 31. Testing Strategy

Every MVP must include relevant tests.

## Unit Tests

Test:

- Question configuration schemas.
- Answer validation.
- Form definition validation.
- Logic evaluation.
- Permission helpers.
- Business rules.
- Form status transitions.

## Integration Tests

Test:

- Database operations.
- Authentication flows.
- Workspace authorization.
- Form CRUD.
- Publishing.
- Public form retrieval.
- Response submission.
- Response validation.

## End-to-End Tests

Use Playwright.

Critical user journeys:

1. Register.
2. Create workspace.
3. Create form.
4. Add questions.
5. Configure questions.
6. Preview form.
7. Publish form.
8. Open public URL.
9. Submit response.
10. View response in dashboard.
11. Export responses.

## Security Tests

Test:

- Unauthorized access.
- Cross-workspace data access.
- Invalid IDs.
- Malformed submissions.
- Invalid answer types.
- Closed forms.
- Draft form access.
- Response limits.
- File upload restrictions.

## Quality Gates

Every completed MVP must pass:

- Typecheck.
- Lint.
- Build.
- Relevant unit tests.
- Relevant integration tests.
- Relevant E2E tests.

Do not claim an MVP is complete if its required checks fail.

---

# 32. Deployment & Environments

## Environments

- Local development.
- Staging.
- Production.

## Infrastructure

- Docker.
- PostgreSQL.
- VPS.
- Reverse proxy.
- HTTPS.
- Object storage.
- Environment-specific configuration.

## Deployment Requirements

- Database migrations.
- Environment validation.
- Health checks.
- Structured logs.
- Backup scheduling.
- Database restore procedure.
- Error monitoring.
- Deployment rollback strategy.

Never run destructive database operations automatically in production.

---

# 33. Development Roadmap

The project will be divided into independent, sequential MVP documents.

Each MVP document will contain an AI execution prompt.

## Foundation

- MVP-01: Project Foundation & Next.js Setup.
- MVP-02: Database Infrastructure & Initial Schema.
- MVP-03: Authentication & Account Management.
- MVP-04: Workspace Management & Authorization.
- MVP-05: Dashboard UI & Application Shell.

## Core Forms

- MVP-06: Forms CRUD & Form Lifecycle.
- MVP-07: Form Definition Schema & Question Registry.
- MVP-08: Form Builder UI.
- MVP-09: Question Types & Question Configuration.
- MVP-10: Builder State, Undo/Redo & Autosave.
- MVP-11: Form Themes & Appearance Customization.
- MVP-12: Form Preview & Validation.

## Public Experience

- MVP-13: Public Form Renderer.
- MVP-14: Conversational Form Experience.
- MVP-15: Classic Form Experience.
- MVP-16: Form Publishing & Public URLs.
- MVP-17: Response Submission Engine.
- MVP-18: Responses Dashboard & Management.
- MVP-19: CSV Export.

## Advanced Form Capabilities

- MVP-20: Conditional Logic Engine.
- MVP-21: Advanced Question Validation.
- MVP-22: Form Templates.
- MVP-23: File Upload Questions.
- MVP-24: Partial Responses & Recovery.
- MVP-25: Advanced Form Settings.

## Insights & SaaS

- MVP-26: Analytics Events & Metrics.
- MVP-27: Analytics Dashboard.
- MVP-28: Email Notifications.
- MVP-29: Team Collaboration & Roles.
- MVP-30: Subscription Plans & Usage Tracking.
- MVP-31: Payment Integration.
- MVP-32: Branding & Embed System.

## Platform Expansion

- MVP-33: Webhooks.
- MVP-34: Developer API.
- MVP-35: AI Form Generator.
- MVP-36: AI Response Insights.
- MVP-37: Platform Admin Panel.
- MVP-38: Production Hardening & Launch.

This roadmap may be adjusted based on actual dependencies and implementation findings.

---

# 34. AI Coding Agent Execution Rules

All implementation work will be delegated to AI coding agents through individual MVP prompts.

The agent must follow these rules.

## 34.1 Before Implementation

1. Read `PLAN.md`.
2. Read `AGENTS.md`.
3. Read the requested MVP document.
4. Inspect the existing repository.
5. Inspect existing modules and conventions.
6. Identify dependencies.
7. Identify potential conflicts.
8. Create an implementation checklist.

Never assume the repository is empty unless verified.

## 34.2 During Implementation

- Implement only the requested MVP.
- Follow the existing architecture.
- Use current stable package versions compatible with the project.
- Avoid unnecessary dependencies.
- Avoid unnecessary abstractions.
- Use TypeScript strict mode.
- Use Zod for runtime validation.
- Use Drizzle ORM for database access.
- Use React Hook Form for complex forms.
- Keep frontend and backend responsibilities separate.
- Avoid business logic inside UI components.
- Avoid duplicated validation logic.
- Reuse existing components and utilities.
- Add database migrations when schema changes.
- Preserve backward compatibility where required.
- Do not silently change unrelated features.

## 34.3 After Implementation

The agent must:

1. Run typecheck.
2. Run lint.
3. Run relevant tests.
4. Run production build.
5. Fix errors introduced by its changes.
6. Review modified files.
7. Check security-sensitive paths.
8. Update documentation when needed.
9. Report completed functionality.
10. Report remaining limitations.
11. Report all checks and their results.

## 34.4 Scope Control

The agent must not:

- Implement future MVPs without authorization.
- Add billing before its designated phase.
- Introduce microservices.
- Add unnecessary infrastructure.
- Replace the selected stack without a strong technical reason.
- Rewrite working modules unnecessarily.
- Remove existing functionality without approval.
- Claim tests passed without actually running them.

## 34.5 Definition of Done

An MVP is complete only when:

- All specified functionality is implemented.
- Acceptance criteria are met.
- Relevant tests pass.
- Typecheck passes.
- Lint passes.
- Build passes.
- Security requirements are satisfied.
- No critical known regression remains.
- Documentation is updated where necessary.

---

# 35. Product Success Criteria

The initial product release should allow a real user to:

1. Register an account.
2. Create a workspace.
3. Create a form.
4. Add different question types.
5. Edit and reorder questions.
6. Customize form appearance.
7. Preview the form.
8. Publish the form.
9. Share a public URL.
10. Receive real responses.
11. View responses.
12. Export responses.

The initial release must be reliable and usable before advanced features are added.

---

# 36. Final Engineering Decisions

The following decisions establish the initial technical direction:

| Area                  | Decision                  |
| --------------------- | ------------------------- |
| Architecture          | Modular Monolith          |
| Repository            | Single Next.js application |
| Package Manager       | pnpm                      |
| Frontend              | Next.js                   |
| Language              | TypeScript                |
| Styling               | Tailwind CSS + shadcn/ui  |
| Form Handling         | React Hook Form + Zod     |
| Drag & Drop           | dnd-kit                   |
| Client State          | Zustand                   |
| Database              | PostgreSQL                |
| ORM                   | Drizzle ORM               |
| Authentication        | Better Auth               |
| Dynamic Configuration | Validated JSONB           |
| File Storage          | S3-compatible storage     |
| Testing               | Vitest + Playwright       |
| Deployment            | Docker + VPS              |
| API Style             | REST                      |
| Product Model         | Multi-tenant SaaS         |
| Development Style     | Sequential AI-driven MVPs |

These decisions should only be changed through an explicit architecture decision after evaluating the technical reason and migration impact.

---

# 37. Important Architectural Principles

1. The Form Definition is the source of truth for form structure.
2. Builder and Renderer must remain independent.
3. Every question type must be extensible through a registry.
4. Client validation must always be repeated on the server.
5. Published form versions must be immutable.
6. Responses must reference the exact published version.
7. Workspace isolation is mandatory.
8. Permissions must be checked server-side.
9. Autosave must not publish changes.
10. Conditional logic must be deterministic and independently testable.
11. Public form rendering must be optimized independently from the dashboard.
12. Dynamic configuration must be validated before use.
13. Avoid premature microservices and unnecessary infrastructure.
14. Every MVP must leave the repository in a working state.
15. Future features must not compromise the reliability of the core form engine.

---

**End of Master Product & Engineering Plan.**

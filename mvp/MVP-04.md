# MVP-04: Workspace Management & Authorization

## Status

Planning document. This file defines the scope and acceptance criteria for MVP-04; it does not authorize implementation by itself.

## Objective

Make workspaces the enforced tenant boundary for authenticated FormFlow users. Users must have a workspace on entering authenticated workspace functionality, workspace lifecycle and membership operations must be safe and role-protected, and every workspace-scoped operation must authorize the signed-in user on the server.

This MVP builds on the existing `workspaces` and `workspace_members` schema and MVP-03 authentication. It does not introduce a second tenancy model or build the MVP-05 dashboard.

## Product decisions

- New accounts receive a default workspace named **My workspace**. Existing authenticated accounts without a workspace receive one idempotently at first authenticated workspace access. The name can be changed later; onboarding does not require a naming step.
- An owner may create and switch between multiple workspaces. A user may belong to multiple workspaces through invitations.
- Workspace roles remain `OWNER`, `ADMIN`, `EDITOR`, and `VIEWER`. MVP-04 enforces workspace-management permissions; form-specific permissions wait until forms exist.
- Email invitations and member administration are included.
- Only an owner may delete a workspace. Non-owner members must first be removed. An empty last workspace may be deleted; a default workspace is recreated at the user's next authenticated workspace entry.
- Define safe ownership and data-retention requirements for eventual account deletion, but keep Better Auth user deletion disabled in MVP-04.

## Scope

### Included

- Authenticated workspace onboarding, including safe, idempotent provisioning for existing accounts that currently have no workspace.
- Workspace create, list, view, rename, and delete operations, plus an active-workspace switcher.
- Membership list and administration: invite, accept, revoke, resend, change eligible roles, and remove members.
- Explicit ownership transfer that preserves the owner metadata/member invariant.
- Server-side workspace membership and role authorization for all workspace-scoped reads and mutations.
- A forward-only migration for any schema changes that implementation proves necessary, including an invitation store if no suitable existing facility exists.
- Focused UI, tests, and documentation for the above behavior.

### Excluded

- Dashboard and form-builder functionality assigned to MVP-05 or later.
- Form-specific permission enforcement, public form access, respondent data, billing, SSO, and organization-wide administration.
- Self-service account deletion or enabling Better Auth user deletion.
- Broad workspace activity/audit history, batch member administration, and advanced invitation controls unless an acceptance criterion below requires them.

## Roles and workspace-management permissions

| Capability | OWNER | ADMIN | EDITOR | VIEWER |
|---|---:|---:|---:|---:|
| View workspace details and member list | Yes | Yes | Yes | Yes |
| Create another workspace | Yes | No | No | No |
| Rename workspace or change workspace settings | Yes | No | No | No |
| Invite members | Yes | Yes, limited to EDITOR/VIEWER | No | No |
| Revoke or resend invitations | Yes | Yes, for invitations they are permitted to manage | No | No |
| Change roles | Yes, except transfer is required for OWNER | EDITOR/VIEWER only | No | No |
| Remove a member | Yes, except the current owner | EDITOR/VIEWER only | No | No |
| Transfer ownership | Yes | No | No | No |
| Delete workspace | Yes | No | No | No |
| Leave workspace | Yes, only after transferring ownership | Yes | Yes | Yes |

Rules:

- The owner cannot be removed, demoted, or leave while still owning the workspace. Ownership transfer must happen first.
- There is exactly one effective owner per workspace. `workspaces.owner_id` and the workspace's `OWNER` membership must identify the same user.
- An ADMIN cannot invite, promote, demote, remove, or otherwise administer an OWNER or ADMIN. Only the owner may assign or change an ADMIN role.
- `EDITOR` and `VIEWER` have no workspace-management write permissions in this MVP. Their form permissions are explicitly deferred.
- Hiding a control in the UI is not authorization. Services must enforce these rules for every request.

## User journeys and acceptance criteria

### Workspace onboarding and selection

1. A newly registered user gets one default workspace and one matching `OWNER` membership; both are created atomically.
2. On the first authenticated workspace access, a legacy user with no workspace gets the same default workspace. Repeated and concurrent requests must not create duplicates.
3. If a provisioning attempt fails, it reports an error and does not leave a workspace without its owner membership, or vice versa.
4. A user sees only workspaces for which they have a membership and can switch between those workspaces.
5. Active-workspace selection is a navigation preference only. Every server read and mutation revalidates the session, membership, and required role; a stale or forged workspace selection grants no access.
6. If the selected workspace was deleted or the user's membership was removed, the next request selects another authorized workspace or performs the documented default-workspace provisioning flow.
7. Workspace names are validated at the server boundary. Slugs remain unique and are generated/updated without disclosing whether another tenant has a conflicting name or slug.

### Workspace lifecycle and ownership

1. Only an OWNER may create another workspace, rename workspace details, transfer ownership, or delete a workspace.
2. A workspace read or mutation for an unknown workspace and a workspace outside the actor's membership must not disclose tenant data; use the repository's consistent not-found/forbidden response policy.
3. Ownership transfer is an explicit owner-confirmed operation and transactionally updates `workspaces.owner_id` and both users' membership roles. The previous owner receives the approved successor role; no intermediate inconsistent state is observable.
4. Transfer fails without changing data if the recipient is not already a member or the owner confirmation is missing/invalid.
5. Workspace deletion requires an explicit confirmation signal and succeeds only for its owner after all non-owner members have been removed. The existing `owner_id ON DELETE RESTRICT` safety behavior must not be weakened.
6. Deleting a user's last workspace is permitted. On the next authenticated workspace entry, the default-workspace policy provisions a replacement. User deletion remains unavailable.
7. Any pre-existing workspace/owner inconsistency discovered during implementation is reported and handled by a reviewed, non-destructive backfill or a documented blocker; migrations must not silently discard or reassign tenant data.

### Invitation and membership lifecycle

1. OWNERs may invite any supported role other than OWNER; ADMINs may invite EDITORs and VIEWERs only.
2. Invitation email addresses are normalized consistently and are bound to the intended workspace and role. Acceptance requires an authenticated account with a verified email matching the invitation address.
3. Invitation secrets are cryptographically random, stored only as a verifier/hash, single-use, and time-limited. The default expiry is seven days unless the implementation's established security policy is stricter.
4. An invitee cannot use an invitation to join a different workspace, accept it with a different email, or gain a role different from the one authorized by the inviter.
5. Successful acceptance atomically creates membership and consumes the invitation. Repeated acceptance fails safely and creates no duplicate membership.
6. Expired and revoked invitations cannot be accepted. Resending invalidates the previous secret and preserves the approved workspace, recipient, and role constraints.
7. Only authorized workspace administrators may list or administer invitations. ADMINs cannot administer invitations granting ADMIN or OWNER access.
8. A user already in a workspace cannot create a duplicate membership by accepting another invitation. The product should return a clear, non-sensitive outcome.
9. Invitation creation, resend, acceptance, and revocation are rate-limited according to project conventions. Responses must not expose unrelated account or workspace existence.
10. Member role changes and removal are authorized server-side and enforce the role matrix and owner invariant. The owner cannot be removed through these operations.

## Authorization and data boundaries

- Derive the actor identity from a verified Better Auth server session. Never accept user identity or workspace ownership from client-controlled fields.
- Treat every supplied workspace ID as untrusted. Load membership and role from the database for each protected operation.
- Put business rules in server-side workspace module functions/services; keep route handlers and server actions responsible for transport and boundary validation, not policy duplication.
- Validate all external input with Zod at server boundaries. Client-side checks are supplementary only.
- Scope every workspace query and mutation by the authorized workspace, and test that cross-workspace IDs cannot access or alter data.
- Return consistent expected errors without leaking internal errors, invitation secrets, or whether unrelated users/workspaces exist.
- Apply rate limits and avoid logging invitation tokens, auth secrets, or sensitive account data.

## Data and migration requirements

The current schema already includes `workspaces` (`owner_id`, name, unique slug, logo URL) and `workspace_members` (workspace/user pair and role). Before implementation:

1. Reinspect the current branch, auth flows, schema, migration history, route conventions, and test setup; preserve any existing uncommitted changes.
2. Audit existing rows for missing owner membership, multiple OWNER memberships, invalid owner references, and orphaned memberships. Produce a safe repair plan for any inconsistent data before applying a migration.
3. Preserve existing workspace IDs and data. Add only forward migrations; do not edit applied migration history or use production schema push.
4. Keep `owner_id ON DELETE RESTRICT`. Preserve unique membership constraints and add only constraints/indexes justified by verified query and integrity requirements.
5. If an invitation table is required, store no raw token; constrain workspace, normalized email, inviter, assigned role, expiry, revocation/consumption state, and creation metadata. Add indexes/uniqueness constraints for actual pending-invitation lookups and acceptance behavior.
6. Review transaction boundaries and database constraints together. Cross-table owner consistency must be guaranteed by service-level transactions and covered by tests even if a simple database constraint cannot express it.

## UI requirements

- Provide a minimal authenticated workspace entry, workspace list/switcher, workspace settings for eligible owners, and member/invitation management for eligible administrators.
- Show loading, empty, success, and actionable error states; expose role-limited controls accessibly and support keyboard interaction.
- Require a clear, explicit confirmation before workspace deletion and ownership transfer.
- Keep the UI within MVP-04 scope; do not build a placeholder dashboard or introduce fake production data.
- Continue using the application's existing Next.js App Router conventions and shared components.

## Testing and verification

Use the configured Vitest and Playwright suites. Tests must exercise behavior, not merely implementation details.

### Unit/integration coverage

- Default workspace and owner membership creation, idempotency, and concurrent/retried onboarding.
- Workspace membership/role authorization for every capability in the role matrix.
- Cross-workspace reads and mutations denied without data disclosure.
- Ownership transfer success, failed confirmation/recipient cases, and transactional consistency.
- Deletion confirmation, member-removal prerequisite, owner protection, and last-workspace reprovisioning.
- Invitation normalization, role restrictions, expiry, revocation, resend invalidation, verified-email match, single-use acceptance, and duplicate membership.
- Invalid input, rate limits, expected errors, and migration/backfill behavior where practical.

### Browser coverage

- New and legacy user workspace onboarding.
- Workspace creation/list/switch/rename by an owner.
- Invitation through acceptance with the invited verified account and correct role.
- Role-restricted member administration and cross-workspace access denial.
- Ownership transfer and guarded deletion journeys, including the empty-last-workspace flow.

### Required project checks

Run the relevant existing scripts and report actual results for typecheck, lint, tests, and build. Run targeted E2E for the workspace journeys. Do not claim a check passed if the script is unavailable or blocked; report that state explicitly. Review the final migration and security-sensitive authorization paths.

## Implementation sequence

1. Re-audit repository state and reconcile the existing workspace/owner data without changing it.
2. Define shared authorization and invitation contracts, Zod schemas, and service boundaries.
3. Implement/test atomic onboarding and role-guarded workspace services.
4. Implement invitation and member lifecycle with transaction-safe acceptance and expiry/revocation rules.
5. Add only the required forward migration(s), then verify them against a safe development/test database.
6. Implement the minimal workspace and member UI using the verified server-side services.
7. Add unit/integration and browser tests for acceptance criteria; run required checks.
8. Update relevant documentation and report changed files, migrations, verification, security findings, and remaining issues.

## Dependencies and unresolved implementation details

- Depends on MVP-03 authenticated sessions and the existing Drizzle schema/migration chain.
- The exact route/server-action naming, selected-workspace persistence mechanism, and email delivery adapter must follow the current repository patterns found at implementation time; selection must never act as authorization.
- Existing email delivery must be reused if available. If no configured sender exists, keep the integration boundary explicit and report the missing credential/service; do not pretend invitations were delivered.
- If an existing data inconsistency prevents safe onboarding or migration, stop the destructive part and document the specific remediation required.

## Definition of done

- All included journeys and role/tenant isolation criteria are implemented and covered by relevant tests.
- Owner metadata and OWNER membership remain consistent through creation, transfer, removal, and deletion.
- Invitation secrets and account/workspace data are protected as specified.
- Required checks have been executed with results reported; no critical failure is hidden.
- Documentation and migration notes are updated, and any unavailable integration or remaining limitation is explicit.

import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { rateLimit } from "@/server/db/schema/auth";
import { user } from "@/server/db/schema/users";
import { forms } from "@/server/db/schema/forms";
import {
  workspaceInvitations,
  workspaceMembers,
  workspaces,
  type WorkspaceRole,
} from "@/server/db/schema/workspaces";
import { getServerEnv } from "@/server/env";
import { sendWorkspaceInvitationEmail } from "@/server/auth/email";
import {
  can,
  canAssignRole,
  canInviteRole,
  canManageMember,
} from "./workspace-policy";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type WorkspaceExecutor = typeof db | DbTransaction;

export type WorkspaceErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_INPUT"
  | "OWNER_INVARIANT"
  | "MEMBERS_REMAIN"
  | "FORMS_REMAIN"
  | "INVITATION_NOT_FOUND"
  | "INVITATION_EXPIRED"
  | "INVITATION_REVOKED"
  | "INVITATION_ACCEPTED"
  | "INVITATION_EMAIL_MISMATCH"
  | "ALREADY_MEMBER"
  | "RATE_LIMITED"
  | "EMAIL_DELIVERY_FAILED";

export class WorkspaceError extends Error {
  constructor(
    readonly code: WorkspaceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "WorkspaceError";
  }
}

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
};

export type WorkspaceOverview = {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  memberCount: number;
  pendingInvitationCount: number | null;
  createdAt: Date;
};

function assertOwnerInvariant(
  workspaceId: string,
  ownerId: string,
  ownerMemberships: Array<{ userId: string }>,
) {
  if (
    ownerMemberships.length !== 1 ||
    ownerMemberships[0]?.userId !== ownerId
  ) {
    throw new WorkspaceError(
      "OWNER_INVARIANT",
      `Workspace ${workspaceId} has inconsistent ownership metadata.`,
    );
  }
}

async function getOwnerMemberships(
  executor: WorkspaceExecutor,
  workspaceId: string,
) {
  return executor
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.role, "OWNER"),
      ),
    );
}

async function authorizeWorkspace(
  executor: WorkspaceExecutor,
  userId: string,
  workspaceId: string,
  capability?: Parameters<typeof can>[1],
) {
  const [record] = await executor
    .select({
      id: workspaces.id,
      ownerId: workspaces.ownerId,
      name: workspaces.name,
      slug: workspaces.slug,
      role: workspaceMembers.role,
      createdAt: workspaces.createdAt,
    })
    .from(workspaces)
    .innerJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, workspaces.id),
        eq(workspaceMembers.userId, userId),
      ),
    )
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  if (!record) {
    throw new WorkspaceError("NOT_FOUND", "Workspace was not found.");
  }

  const owners = await getOwnerMemberships(executor, record.id);
  assertOwnerInvariant(record.id, record.ownerId, owners);

  if (capability && !can(record.role, capability)) {
    throw new WorkspaceError(
      "FORBIDDEN",
      "You do not have permission to perform this workspace action.",
    );
  }

  return record;
}

async function lockWorkspace(
  transaction: DbTransaction,
  workspaceId: string,
  mode: "share" | "update" = "update",
) {
  const [workspace] = await transaction
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for(mode)
    .limit(1);

  if (!workspace) {
    throw new WorkspaceError("NOT_FOUND", "Workspace was not found.");
  }
}

function createSlug(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "workspace"}-${randomBytes(6).toString("hex")}`;
}

export async function ensureDefaultWorkspace(userId: string) {
  return db.transaction(async (transaction) => {
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`,
    );

    const owned = await transaction
      .select({
        id: workspaces.id,
        ownerId: workspaces.ownerId,
      })
      .from(workspaces)
      .where(eq(workspaces.ownerId, userId));

    for (const workspace of owned) {
      const currentMembership = await transaction
        .select({ role: workspaceMembers.role })
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, workspace.id),
            eq(workspaceMembers.userId, userId),
          ),
        )
        .limit(1);
      const ownerMemberships = await getOwnerMemberships(
        transaction,
        workspace.id,
      );
      if (ownerMemberships.length === 0) {
        if (currentMembership[0]) {
          throw new WorkspaceError(
            "OWNER_INVARIANT",
            "Workspace owner has a conflicting membership role.",
          );
        }
        await transaction.insert(workspaceMembers).values({
          workspaceId: workspace.id,
          userId,
          role: "OWNER",
        });
      } else {
        assertOwnerInvariant(workspace.id, workspace.ownerId, ownerMemberships);
      }
    }

    const memberships = await transaction
      .select({
        workspaceId: workspaceMembers.workspaceId,
        role: workspaceMembers.role,
        ownerId: workspaces.ownerId,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(eq(workspaceMembers.userId, userId));

    for (const membership of memberships) {
      const owners = await getOwnerMemberships(
        transaction,
        membership.workspaceId,
      );
      assertOwnerInvariant(membership.workspaceId, membership.ownerId, owners);
      if (membership.role === "OWNER" && membership.ownerId !== userId) {
        throw new WorkspaceError(
          "OWNER_INVARIANT",
          "Workspace owner membership does not match the workspace owner.",
        );
      }
    }

    if (memberships[0]) {
      return memberships[0].workspaceId;
    }

    const [created] = await transaction
      .insert(workspaces)
      .values({
        name: "My workspace",
        slug: createSlug("My workspace"),
        ownerId: userId,
      })
      .returning({ id: workspaces.id, ownerId: workspaces.ownerId });

    if (!created) {
      throw new Error("Default workspace creation did not return a row.");
    }

    await transaction.insert(workspaceMembers).values({
      workspaceId: created.id,
      userId,
      role: "OWNER",
    });

    return created.id;
  });
}

/**
 * Read-only membership lookup. Never provisions a workspace, so it is safe to
 * use on request paths that must not write.
 */
export async function listUserWorkspaceSummaries(
  userId: string,
): Promise<WorkspaceSummary[]> {
  const memberships = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      role: workspaceMembers.role,
      ownerId: workspaces.ownerId,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(workspaces.name, workspaces.id);

  for (const workspace of memberships) {
    const owners = await getOwnerMemberships(db, workspace.id);
    assertOwnerInvariant(workspace.id, workspace.ownerId, owners);
  }

  return memberships.map(({ ownerId: _ownerId, ...workspace }) => workspace);
}

export async function listUserWorkspaces(userId: string) {
  let memberships = await listUserWorkspaceSummaries(userId);

  if (memberships.length === 0) {
    await ensureDefaultWorkspace(userId);
    memberships = await listUserWorkspaceSummaries(userId);
  }

  return memberships;
}

export async function getWorkspaceOverview(
  userId: string,
  workspaceId: string,
): Promise<WorkspaceOverview> {
  const workspace = await authorizeWorkspace(db, userId, workspaceId);

  const [memberCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId));

  const canSeeInvitations =
    workspace.role === "OWNER" || workspace.role === "ADMIN";
  let pendingInvitationCount: number | null = null;

  if (canSeeInvitations) {
    const [invitationCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.workspaceId, workspaceId),
          isNull(workspaceInvitations.acceptedAt),
          isNull(workspaceInvitations.revokedAt),
        ),
      );
    pendingInvitationCount = invitationCount?.count ?? 0;
  }

  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    role: workspace.role,
    memberCount: memberCount?.count ?? 0,
    pendingInvitationCount,
    createdAt: workspace.createdAt,
  };
}

export async function getWorkspaceDetails(userId: string, workspaceId: string) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId, "share");
    const workspace = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
    );
    const members = await transaction
      .select({
        id: workspaceMembers.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        role: workspaceMembers.role,
        joinedAt: workspaceMembers.joinedAt,
      })
      .from(workspaceMembers)
      .innerJoin(user, eq(user.id, workspaceMembers.userId))
      .where(eq(workspaceMembers.workspaceId, workspaceId));
    const pendingInvitations =
      workspace.role === "OWNER" || workspace.role === "ADMIN"
        ? await transaction
            .select({
              id: workspaceInvitations.id,
              email: workspaceInvitations.email,
              role: workspaceInvitations.role,
              expiresAt: workspaceInvitations.expiresAt,
              invitedBy: workspaceInvitations.invitedBy,
            })
            .from(workspaceInvitations)
            .where(
              and(
                eq(workspaceInvitations.workspaceId, workspaceId),
                isNull(workspaceInvitations.acceptedAt),
                isNull(workspaceInvitations.revokedAt),
              ),
            )
        : [];

    return { ...workspace, members, pendingInvitations };
  });
}

export async function createWorkspace(userId: string, name: string) {
  await ensureDefaultWorkspace(userId);
  return db.transaction(async (transaction) => {
    const [ownedWorkspace] = await transaction
      .select({
        workspaceId: workspaceMembers.workspaceId,
        ownerId: workspaces.ownerId,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(
        and(
          eq(workspaceMembers.userId, userId),
          eq(workspaceMembers.role, "OWNER"),
        ),
      )
      .for("update")
      .limit(1);

    if (!ownedWorkspace) {
      throw new WorkspaceError(
        "FORBIDDEN",
        "Only owners can create workspaces.",
      );
    }
    const ownerMemberships = await getOwnerMemberships(
      transaction,
      ownedWorkspace.workspaceId,
    );
    assertOwnerInvariant(
      ownedWorkspace.workspaceId,
      ownedWorkspace.ownerId,
      ownerMemberships,
    );

    const [created] = await transaction
      .insert(workspaces)
      .values({ name, slug: createSlug(name), ownerId: userId })
      .returning({ id: workspaces.id });

    if (!created) {
      throw new Error("Workspace creation did not return a row.");
    }

    await transaction.insert(workspaceMembers).values({
      workspaceId: created.id,
      userId,
      role: "OWNER",
    });

    return created.id;
  });
}

export async function updateWorkspaceName(
  userId: string,
  workspaceId: string,
  name: string,
) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "manage-settings",
    );
    await transaction
      .update(workspaces)
      .set({ name, updatedAt: new Date() })
      .where(eq(workspaces.id, workspaceId));
  });
}

export async function deleteWorkspace(
  userId: string,
  workspaceId: string,
  confirmation: string,
) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const workspace = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "delete-workspace",
    );

    if (confirmation !== workspace.name) {
      throw new WorkspaceError(
        "INVALID_INPUT",
        "Workspace name did not match.",
      );
    }

    const members = await transaction
      .select({ userId: workspaceMembers.userId })
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspaceId));
    if (members.length !== 1 || members[0]?.userId !== userId) {
      throw new WorkspaceError(
        "MEMBERS_REMAIN",
        "Remove all other members before deleting this workspace.",
      );
    }

    const [existingForm] = await transaction
      .select({ id: forms.id })
      .from(forms)
      .where(eq(forms.workspaceId, workspaceId))
      .limit(1);
    if (existingForm) {
      throw new WorkspaceError(
        "FORMS_REMAIN",
        "Delete all forms before deleting this workspace.",
      );
    }

    await transaction.delete(workspaces).where(eq(workspaces.id, workspaceId));
  });
}

export async function transferWorkspaceOwnership(
  userId: string,
  workspaceId: string,
  nextOwnerId: string,
  previousOwnerRole: Exclude<WorkspaceRole, "OWNER">,
) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "transfer-ownership",
    );
    if (nextOwnerId === userId) {
      throw new WorkspaceError(
        "INVALID_INPUT",
        "Select another workspace member.",
      );
    }

    const [nextOwner] = await transaction
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, nextOwnerId),
        ),
      )
      .limit(1);
    if (!nextOwner || nextOwner.role === "OWNER") {
      throw new WorkspaceError("INVALID_INPUT", "Select an existing member.");
    }

    await transaction
      .update(workspaces)
      .set({ ownerId: nextOwnerId, updatedAt: new Date() })
      .where(eq(workspaces.id, workspaceId));
    await transaction
      .update(workspaceMembers)
      .set({ role: previousOwnerRole })
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      );
    await transaction
      .update(workspaceMembers)
      .set({ role: "OWNER" })
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, nextOwnerId),
        ),
      );
  });
}

export async function changeMemberRole(
  userId: string,
  workspaceId: string,
  memberId: string,
  nextRole: Exclude<WorkspaceRole, "OWNER">,
) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "manage-member",
    );
    const [target] = await transaction
      .select({ userId: workspaceMembers.userId, role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    if (
      !target ||
      !canAssignRole(actor.role, target.role, nextRole) ||
      target.userId === userId
    ) {
      throw new WorkspaceError(
        "FORBIDDEN",
        "You cannot change this member's role.",
      );
    }

    await transaction
      .update(workspaceMembers)
      .set({ role: nextRole })
      .where(eq(workspaceMembers.id, memberId));
  });
}

export async function removeWorkspaceMember(
  userId: string,
  workspaceId: string,
  memberId: string,
) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "manage-member",
    );
    const [target] = await transaction
      .select({ userId: workspaceMembers.userId, role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    if (!target || !canManageMember(actor.role, target.role)) {
      throw new WorkspaceError("FORBIDDEN", "You cannot remove this member.");
    }

    await transaction
      .delete(workspaceMembers)
      .where(eq(workspaceMembers.id, memberId));
  });
}

export async function leaveWorkspace(userId: string, workspaceId: string) {
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(transaction, userId, workspaceId);
    if (actor.role === "OWNER") {
      throw new WorkspaceError(
        "FORBIDDEN",
        "Transfer ownership before leaving this workspace.",
      );
    }
    await transaction
      .delete(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      );
  });
}

async function enforceRateLimit(
  userId: string,
  action: string,
  maxPerMinute: number,
) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const key = `workspace:${userId}:${action}`;
  const [result] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${rateLimit.lastRequest} < ${windowStart} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${rateLimit.lastRequest} < ${windowStart} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });

  if (!result || result.count > maxPerMinute) {
    throw new WorkspaceError(
      "RATE_LIMITED",
      "Too many workspace requests. Wait a minute and try again.",
    );
  }
}

function hashInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function isInvitationActive(invitation: {
  acceptedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}) {
  return (
    !invitation.acceptedAt &&
    !invitation.revokedAt &&
    invitation.expiresAt.getTime() > Date.now()
  );
}

export async function createWorkspaceInvitation(
  userId: string,
  workspaceId: string,
  input: { email: string; role: Exclude<WorkspaceRole, "OWNER"> },
) {
  await enforceRateLimit(userId, "invite-create", 10);
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashInvitationToken(token);
  const email = input.email.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const workspace = await db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "invite-member",
    );
    if (!canInviteRole(actor.role, input.role)) {
      throw new WorkspaceError("FORBIDDEN", "You cannot invite that role.");
    }

    const [existingMember] = await transaction
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .innerJoin(user, eq(user.id, workspaceMembers.userId))
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          sql`lower(${user.email}) = ${email}`,
        ),
      )
      .limit(1);
    if (existingMember) {
      throw new WorkspaceError(
        "ALREADY_MEMBER",
        "This user is already a member.",
      );
    }

    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`${workspaceId}:${email}`}, 0))`,
    );
    const [existingInvite] = await transaction
      .select()
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.workspaceId, workspaceId),
          eq(workspaceInvitations.email, email),
        ),
      )
      .limit(1);

    if (existingInvite && isInvitationActive(existingInvite)) {
      throw new WorkspaceError(
        "INVALID_INPUT",
        "An active invitation already exists for this address.",
      );
    }

    await transaction
      .insert(workspaceInvitations)
      .values({
        workspaceId,
        email,
        role: input.role,
        invitedBy: userId,
        tokenHash,
        expiresAt,
        acceptedAt: null,
        revokedAt: null,
      })
      .onConflictDoUpdate({
        target: [workspaceInvitations.workspaceId, workspaceInvitations.email],
        set: {
          role: input.role,
          invitedBy: userId,
          tokenHash,
          expiresAt,
          acceptedAt: null,
          revokedAt: null,
          updatedAt: new Date(),
        },
      });

    return actor;
  });

  const inviteUrl = new URL(
    "/invitations/accept",
    getServerEnv().BETTER_AUTH_URL,
  );
  inviteUrl.searchParams.set("token", token);
  try {
    await sendWorkspaceInvitationEmail(email, workspace.name, inviteUrl.href);
  } catch (error) {
    await db
      .update(workspaceInvitations)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(eq(workspaceInvitations.tokenHash, tokenHash));
    console.error("Workspace invitation email delivery failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new WorkspaceError(
      "EMAIL_DELIVERY_FAILED",
      "The invitation could not be delivered. Check email configuration and try again.",
    );
  }

  return { email, role: input.role, expiresAt };
}

export async function resendWorkspaceInvitation(
  userId: string,
  workspaceId: string,
  invitationId: string,
) {
  await enforceRateLimit(userId, "invite-resend", 10);
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashInvitationToken(token);
  const invitation = await db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "invite-member",
    );
    const [existingInvite] = await transaction
      .select()
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.id, invitationId),
          eq(workspaceInvitations.workspaceId, workspaceId),
        ),
      )
      .limit(1);
    if (!existingInvite || existingInvite.acceptedAt) {
      throw new WorkspaceError(
        "INVITATION_NOT_FOUND",
        "Invitation is no longer available.",
      );
    }
    if (!canInviteRole(actor.role, existingInvite.role)) {
      throw new WorkspaceError(
        "FORBIDDEN",
        "You cannot resend this invitation.",
      );
    }

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await transaction
      .update(workspaceInvitations)
      .set({
        tokenHash,
        expiresAt,
        revokedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(workspaceInvitations.id, invitationId));
    return { ...existingInvite, expiresAt, tokenHash, workspace: actor };
  });

  const inviteUrl = new URL(
    "/invitations/accept",
    getServerEnv().BETTER_AUTH_URL,
  );
  inviteUrl.searchParams.set("token", token);
  try {
    await sendWorkspaceInvitationEmail(
      invitation.email,
      invitation.workspace.name,
      inviteUrl.href,
    );
  } catch (error) {
    await db
      .update(workspaceInvitations)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(eq(workspaceInvitations.tokenHash, tokenHash));
    console.error("Workspace invitation resend failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw new WorkspaceError(
      "EMAIL_DELIVERY_FAILED",
      "The invitation could not be delivered. Check email configuration and try again.",
    );
  }
}

export async function revokeWorkspaceInvitation(
  userId: string,
  workspaceId: string,
  invitationId: string,
) {
  await enforceRateLimit(userId, "invite-revoke", 20);
  return db.transaction(async (transaction) => {
    await lockWorkspace(transaction, workspaceId);
    const actor = await authorizeWorkspace(
      transaction,
      userId,
      workspaceId,
      "invite-member",
    );
    const [invitation] = await transaction
      .select({ role: workspaceInvitations.role })
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.id, invitationId),
          eq(workspaceInvitations.workspaceId, workspaceId),
          isNull(workspaceInvitations.acceptedAt),
          isNull(workspaceInvitations.revokedAt),
        ),
      )
      .limit(1);
    if (!invitation || !canInviteRole(actor.role, invitation.role)) {
      throw new WorkspaceError(
        "INVITATION_NOT_FOUND",
        "Invitation is no longer available.",
      );
    }
    await transaction
      .update(workspaceInvitations)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(eq(workspaceInvitations.id, invitationId));
  });
}

export async function acceptWorkspaceInvitation(
  userId: string,
  email: string,
  emailVerified: boolean,
  token: string,
) {
  await enforceRateLimit(userId, "invite-accept", 10);
  if (!emailVerified) {
    throw new WorkspaceError(
      "FORBIDDEN",
      "Verify your email address before accepting a workspace invitation.",
    );
  }
  const tokenHash = hashInvitationToken(token);

  return db.transaction(async (transaction) => {
    const [knownInvitation] = await transaction
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.tokenHash, tokenHash))
      .limit(1);
    if (!knownInvitation) {
      throw new WorkspaceError(
        "INVITATION_NOT_FOUND",
        "Invitation is invalid or no longer available.",
      );
    }
    await lockWorkspace(transaction, knownInvitation.workspaceId);
    const [invitation] = await transaction
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.id, knownInvitation.id))
      .for("update")
      .limit(1);
    if (!invitation) {
      throw new WorkspaceError(
        "INVITATION_NOT_FOUND",
        "Invitation is invalid or no longer available.",
      );
    }
    if (invitation.acceptedAt) {
      throw new WorkspaceError(
        "INVITATION_ACCEPTED",
        "This invitation has already been accepted.",
      );
    }
    if (invitation.revokedAt) {
      throw new WorkspaceError(
        "INVITATION_REVOKED",
        "This invitation was revoked.",
      );
    }
    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new WorkspaceError(
        "INVITATION_EXPIRED",
        "This invitation has expired.",
      );
    }
    if (invitation.email !== email.trim().toLowerCase()) {
      throw new WorkspaceError(
        "INVITATION_EMAIL_MISMATCH",
        "Sign in with the verified email address this invitation was sent to.",
      );
    }

    const [workspace] = await transaction
      .select({
        id: workspaces.id,
        ownerId: workspaces.ownerId,
      })
      .from(workspaces)
      .where(eq(workspaces.id, invitation.workspaceId))
      .limit(1);
    if (!workspace) {
      throw new WorkspaceError(
        "INVITATION_NOT_FOUND",
        "Invitation is invalid or no longer available.",
      );
    }
    const owners = await getOwnerMemberships(transaction, workspace.id);
    assertOwnerInvariant(workspace.id, workspace.ownerId, owners);
    const [existingMembership] = await transaction
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, invitation.workspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      )
      .limit(1);
    if (existingMembership) {
      throw new WorkspaceError(
        "ALREADY_MEMBER",
        "You are already a workspace member.",
      );
    }

    await transaction.insert(workspaceMembers).values({
      workspaceId: invitation.workspaceId,
      userId,
      role: invitation.role,
    });
    await transaction
      .update(workspaceInvitations)
      .set({ acceptedAt: new Date(), updatedAt: new Date() })
      .where(eq(workspaceInvitations.id, invitation.id));
    return invitation.workspaceId;
  });
}

export async function setActiveWorkspace(userId: string, workspaceId: string) {
  await authorizeWorkspace(db, userId, workspaceId);
}

export async function getWorkspaceInvitation(token: string) {
  const [invitation] = await db
    .select({
      email: workspaceInvitations.email,
      role: workspaceInvitations.role,
      expiresAt: workspaceInvitations.expiresAt,
      acceptedAt: workspaceInvitations.acceptedAt,
      revokedAt: workspaceInvitations.revokedAt,
      workspaceName: workspaces.name,
    })
    .from(workspaceInvitations)
    .innerJoin(workspaces, eq(workspaces.id, workspaceInvitations.workspaceId))
    .where(eq(workspaceInvitations.tokenHash, hashInvitationToken(token)))
    .limit(1);

  if (!invitation) {
    return null;
  }

  return {
    email: invitation.email,
    role: invitation.role,
    workspaceName: invitation.workspaceName,
    expiresAt: invitation.expiresAt,
    expired: invitation.expiresAt.getTime() <= Date.now(),
    accepted: invitation.acceptedAt !== null,
    revoked: invitation.revokedAt !== null,
  };
}

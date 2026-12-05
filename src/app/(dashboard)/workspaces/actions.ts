"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/server/auth/session";
import {
  WorkspaceError,
  acceptWorkspaceInvitation,
  changeMemberRole,
  createWorkspace,
  createWorkspaceInvitation,
  deleteWorkspace,
  leaveWorkspace,
  removeWorkspaceMember,
  resendWorkspaceInvitation,
  revokeWorkspaceInvitation,
  setActiveWorkspace,
  transferWorkspaceOwnership,
  updateWorkspaceName,
} from "@/server/modules/workspaces/workspace.service";
import {
  ACTIVE_WORKSPACE_COOKIE,
  activeWorkspaceCookieOptions,
} from "@/server/modules/workspaces/workspace-cookie";
import {
  invitationTokenSchema,
  workspaceIdSchema,
  workspaceInviteSchema,
  workspaceMemberRoleSchema,
  workspaceNameSchema,
} from "@/server/modules/workspaces/workspace.schemas";

const workspaceIdInput = z.object({ workspaceId: workspaceIdSchema });

function field(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function reportWorkspaceError(error: unknown, path: string): never {
  if (!(error instanceof WorkspaceError)) {
    throw error;
  }
  const query = new URLSearchParams({ error: error.code.toLowerCase() });
  redirect(`${path}?${query.toString()}`);
}

function refreshWorkspace(workspaceId: string) {
  revalidatePath("/workspaces");
  revalidatePath(`/workspaces/${workspaceId}`);
}

async function saveActiveWorkspace(workspaceId: string) {
  const cookieStore = await cookies();
  cookieStore.set(
    ACTIVE_WORKSPACE_COOKIE,
    workspaceId,
    activeWorkspaceCookieOptions,
  );
}

export async function createWorkspaceAction(formData: FormData) {
  const session = await requireSession();
  const parsed = workspaceNameSchema.safeParse(field(formData, "name"));
  if (!parsed.success) {
    redirect("/workspaces?error=invalid-name");
  }

  try {
    const workspaceId = await createWorkspace(session.user.id, parsed.data);
    await saveActiveWorkspace(workspaceId);
    refreshWorkspace(workspaceId);
    redirect(`/workspaces/${workspaceId}`);
  } catch (error) {
    reportWorkspaceError(error, "/workspaces");
  }
}

export async function selectWorkspaceAction(formData: FormData) {
  const session = await requireSession();
  const parsed = workspaceIdInput.safeParse({
    workspaceId: field(formData, "workspaceId"),
  });
  if (!parsed.success) {
    redirect("/workspaces?error=invalid-workspace");
  }

  try {
    await setActiveWorkspace(session.user.id, parsed.data.workspaceId);
  } catch (error) {
    reportWorkspaceError(error, "/workspaces");
  }

  await saveActiveWorkspace(parsed.data.workspaceId);
  redirect(`/workspaces/${parsed.data.workspaceId}`);
}

export async function switchWorkspaceAction(workspaceId: string) {
  const session = await requireSession();
  const parsed = workspaceIdSchema.safeParse(workspaceId);
  if (!parsed.success) {
    redirect("/dashboard?error=invalid-workspace");
  }

  try {
    await setActiveWorkspace(session.user.id, parsed.data);
  } catch (error) {
    reportWorkspaceError(error, "/dashboard");
  }

  await saveActiveWorkspace(parsed.data);
  revalidatePath("/dashboard");
  revalidatePath("/workspaces");
  redirect("/dashboard");
}

export async function renameWorkspaceAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const name = workspaceNameSchema.safeParse(field(formData, "name"));
  if (!workspaceId.success || !name.success) {
    redirect("/workspaces?error=invalid-input");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await updateWorkspaceName(session.user.id, workspaceId.data, name.data);
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=workspace-updated`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function deleteWorkspaceAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const confirmation = field(formData, "confirmation");
  if (!workspaceId.success) {
    redirect("/workspaces?error=invalid-workspace");
  }

  try {
    await deleteWorkspace(session.user.id, workspaceId.data, confirmation);
  } catch (error) {
    reportWorkspaceError(error, `/workspaces/${workspaceId.data}`);
  }

  const cookieStore = await cookies();
  if (cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value === workspaceId.data) {
    cookieStore.delete(ACTIVE_WORKSPACE_COOKIE);
  }
  revalidatePath("/workspaces");
  redirect("/workspaces?notice=workspace-deleted");
}

export async function transferOwnershipAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const nextOwnerId = z
    .string()
    .min(1)
    .max(255)
    .safeParse(field(formData, "nextOwnerId"));
  const role = workspaceMemberRoleSchema.safeParse(
    field(formData, "previousOwnerRole"),
  );
  if (
    !workspaceId.success ||
    !nextOwnerId.success ||
    !role.success ||
    field(formData, "confirmTransfer") !== "yes"
  ) {
    redirect("/workspaces?error=invalid-input");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await transferWorkspaceOwnership(
      session.user.id,
      workspaceId.data,
      nextOwnerId.data,
      role.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=ownership-transferred`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function changeMemberRoleAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const memberId = z.string().uuid().safeParse(field(formData, "memberId"));
  const role = workspaceMemberRoleSchema.safeParse(field(formData, "role"));
  if (!workspaceId.success || !memberId.success || !role.success) {
    redirect("/workspaces?error=invalid-input");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await changeMemberRole(
      session.user.id,
      workspaceId.data,
      memberId.data,
      role.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=member-role-updated`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function removeMemberAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const memberId = z.string().uuid().safeParse(field(formData, "memberId"));
  if (!workspaceId.success || !memberId.success) {
    redirect("/workspaces?error=invalid-input");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await removeWorkspaceMember(
      session.user.id,
      workspaceId.data,
      memberId.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=member-removed`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function leaveWorkspaceAction(formData: FormData) {
  const session = await requireSession();
  const parsed = workspaceIdInput.safeParse({
    workspaceId: field(formData, "workspaceId"),
  });
  if (!parsed.success) {
    redirect("/workspaces?error=invalid-workspace");
  }

  try {
    await leaveWorkspace(session.user.id, parsed.data.workspaceId);
  } catch (error) {
    reportWorkspaceError(error, `/workspaces/${parsed.data.workspaceId}`);
  }

  const cookieStore = await cookies();
  if (
    cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value === parsed.data.workspaceId
  ) {
    cookieStore.delete(ACTIVE_WORKSPACE_COOKIE);
  }
  refreshWorkspace(parsed.data.workspaceId);
  redirect("/workspaces?notice=workspace-left");
}

export async function inviteMemberAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const invite = workspaceInviteSchema.safeParse({
    email: field(formData, "email"),
    role: field(formData, "role"),
  });
  if (!workspaceId.success || !invite.success) {
    redirect("/workspaces?error=invalid-invitation");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await createWorkspaceInvitation(
      session.user.id,
      workspaceId.data,
      invite.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=invitation-sent`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function resendInvitationAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const invitationId = z
    .string()
    .uuid()
    .safeParse(field(formData, "invitationId"));
  if (!workspaceId.success || !invitationId.success) {
    redirect("/workspaces?error=invalid-invitation");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await resendWorkspaceInvitation(
      session.user.id,
      workspaceId.data,
      invitationId.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=invitation-resent`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function revokeInvitationAction(formData: FormData) {
  const session = await requireSession();
  const workspaceId = workspaceIdSchema.safeParse(
    field(formData, "workspaceId"),
  );
  const invitationId = z
    .string()
    .uuid()
    .safeParse(field(formData, "invitationId"));
  if (!workspaceId.success || !invitationId.success) {
    redirect("/workspaces?error=invalid-invitation");
  }

  const path = `/workspaces/${workspaceId.data}`;
  try {
    await revokeWorkspaceInvitation(
      session.user.id,
      workspaceId.data,
      invitationId.data,
    );
    refreshWorkspace(workspaceId.data);
    redirect(`${path}?notice=invitation-revoked`);
  } catch (error) {
    reportWorkspaceError(error, path);
  }
}

export async function acceptInvitationAction(formData: FormData) {
  const session = await requireSession();
  const token = invitationTokenSchema.safeParse(field(formData, "token"));
  if (!token.success) {
    redirect("/workspaces?error=invalid-invitation");
  }

  try {
    const workspaceId = await acceptWorkspaceInvitation(
      session.user.id,
      session.user.email,
      session.user.emailVerified,
      token.data,
    );
    await setActiveWorkspace(session.user.id, workspaceId);
    await saveActiveWorkspace(workspaceId);
    refreshWorkspace(workspaceId);
    redirect(`/workspaces/${workspaceId}?notice=invitation-accepted`);
  } catch (error) {
    reportWorkspaceError(error, "/workspaces");
  }
}

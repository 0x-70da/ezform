import type { WorkspaceRole } from "@/server/db/schema/workspaces";

export type WorkspaceCapability =
  | "view"
  | "manage-settings"
  | "invite-member"
  | "manage-member"
  | "transfer-ownership"
  | "delete-workspace";

const permissions: Record<WorkspaceRole, ReadonlySet<WorkspaceCapability>> = {
  OWNER: new Set([
    "view",
    "manage-settings",
    "invite-member",
    "manage-member",
    "transfer-ownership",
    "delete-workspace",
  ]),
  ADMIN: new Set(["view", "invite-member", "manage-member"]),
  EDITOR: new Set(["view"]),
  VIEWER: new Set(["view"]),
};

export function can(role: WorkspaceRole, capability: WorkspaceCapability) {
  return permissions[role].has(capability);
}

export function canInviteRole(
  actorRole: WorkspaceRole,
  invitedRole: WorkspaceRole,
) {
  if (invitedRole === "OWNER") {
    return false;
  }
  return (
    actorRole === "OWNER" || (actorRole === "ADMIN" && invitedRole !== "ADMIN")
  );
}

export function canManageMember(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
) {
  if (targetRole === "OWNER") {
    return false;
  }
  return (
    actorRole === "OWNER" || (actorRole === "ADMIN" && targetRole !== "ADMIN")
  );
}

export function canAssignRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
  nextRole: WorkspaceRole,
) {
  return (
    canManageMember(actorRole, targetRole) &&
    (actorRole === "OWNER" || nextRole === "EDITOR" || nextRole === "VIEWER")
  );
}

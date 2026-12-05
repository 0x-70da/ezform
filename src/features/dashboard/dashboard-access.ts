import type { WorkspaceRole } from "@/server/db/schema/workspaces";

export type DashboardVisibility = {
  canInviteMembers: boolean;
  canSeePendingInvitations: boolean;
  canManageWorkspaceSettings: boolean;
  canTransferOwnership: boolean;
  canCreateWorkspace: boolean;
};

export function getDashboardVisibility(
  role: WorkspaceRole,
): DashboardVisibility {
  const isOwner = role === "OWNER";
  const isAdmin = isOwner || role === "ADMIN";

  return {
    canInviteMembers: isAdmin,
    canSeePendingInvitations: isAdmin,
    canManageWorkspaceSettings: isOwner,
    canTransferOwnership: isOwner,
    canCreateWorkspace: isOwner,
  };
}

export function formatRole(role: WorkspaceRole): string {
  return role.toLowerCase();
}

export function formatMemberCount(count: number): string {
  return `${count} ${count === 1 ? "member" : "members"}`;
}

export function formatInvitationCount(count: number): string {
  return `${count} pending ${count === 1 ? "invitation" : "invitations"}`;
}

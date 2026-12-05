import { defineRelations } from "drizzle-orm";
import { user } from "./users";
import {
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from "./workspaces";

export const relations = defineRelations(
  { user, workspaces, workspaceMembers, workspaceInvitations },
  (r) => ({
    user: {
      ownedWorkspaces: r.many.workspaces(),
      workspaceMemberships: r.many.workspaceMembers(),
      sentWorkspaceInvitations: r.many.workspaceInvitations(),
    },
    workspaces: {
      owner: r.one.user({
        from: r.workspaces.ownerId,
        to: r.user.id,
      }),
      members: r.many.workspaceMembers(),
      invitations: r.many.workspaceInvitations(),
    },
    workspaceMembers: {
      workspace: r.one.workspaces({
        from: r.workspaceMembers.workspaceId,
        to: r.workspaces.id,
      }),
      user: r.one.user({
        from: r.workspaceMembers.userId,
        to: r.user.id,
      }),
    },
    workspaceInvitations: {
      workspace: r.one.workspaces({
        from: r.workspaceInvitations.workspaceId,
        to: r.workspaces.id,
      }),
      inviter: r.one.user({
        from: r.workspaceInvitations.invitedBy,
        to: r.user.id,
      }),
    },
  }),
);

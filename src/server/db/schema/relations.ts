import { defineRelations } from "drizzle-orm";
import { user } from "./users";
import { workspaceMembers, workspaces } from "./workspaces";

export const relations = defineRelations(
  { user, workspaces, workspaceMembers },
  (r) => ({
    user: {
      ownedWorkspaces: r.many.workspaces(),
      workspaceMemberships: r.many.workspaceMembers(),
    },
    workspaces: {
      owner: r.one.user({
        from: r.workspaces.ownerId,
        to: r.user.id,
      }),
      members: r.many.workspaceMembers(),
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
  }),
);

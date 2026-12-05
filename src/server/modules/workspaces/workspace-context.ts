import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import {
  ACTIVE_WORKSPACE_COOKIE,
  pickActiveWorkspace,
} from "./workspace-cookie";
import {
  ensureDefaultWorkspace,
  listUserWorkspaceSummaries,
  type WorkspaceSummary,
} from "./workspace.service";

export type WorkspaceContext = {
  memberships: WorkspaceSummary[];
  active: WorkspaceSummary;
};

/**
 * Resolves the signed-in user's authorized workspaces and active workspace.
 *
 * The active workspace is a navigation preference only. A cookie value is
 * validated against current memberships and never grants authorization.
 * Provisioning runs at most once, and only when the user has no memberships.
 */
export const getWorkspaceContext = cache(
  async (userId: string): Promise<WorkspaceContext> => {
    let memberships = await listUserWorkspaceSummaries(userId);

    if (memberships.length === 0) {
      await ensureDefaultWorkspace(userId);
      memberships = await listUserWorkspaceSummaries(userId);
    }

    if (memberships.length === 0) {
      throw new Error(
        "The authenticated user has no workspace membership after provisioning.",
      );
    }

    const cookieStore = await cookies();
    const active = pickActiveWorkspace(
      memberships,
      cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value,
    );

    if (!active) {
      throw new Error("The active workspace could not be resolved.");
    }

    return { memberships, active };
  },
);

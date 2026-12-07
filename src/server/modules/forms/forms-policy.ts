import type { WorkspaceRole } from "@/server/db/schema/workspaces";

export type FormCapability =
  | "list"
  | "view"
  | "create"
  | "update"
  | "duplicate"
  | "archive"
  | "restore"
  | "delete";

const capabilities: Record<WorkspaceRole, readonly FormCapability[]> = {
  OWNER: [
    "list",
    "view",
    "create",
    "update",
    "duplicate",
    "archive",
    "restore",
    "delete",
  ],
  ADMIN: [
    "list",
    "view",
    "create",
    "update",
    "duplicate",
    "archive",
    "restore",
    "delete",
  ],
  EDITOR: ["list", "view", "create", "update", "duplicate"],
  VIEWER: ["list", "view"],
};

export function canManageForm(role: WorkspaceRole, capability: FormCapability) {
  return capabilities[role].includes(capability);
}

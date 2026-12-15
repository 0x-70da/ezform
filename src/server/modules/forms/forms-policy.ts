import type { WorkspaceRole } from "@/server/db/schema/workspaces";

export type FormCapability =
  | "list"
  | "view"
  | "create"
  | "update"
  | "duplicate"
  | "archive"
  | "restore"
  | "delete"
  | "publish"
  | "close"
  | "reopen";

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
    "publish",
    "close",
    "reopen",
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
    "publish",
    "close",
    "reopen",
  ],
  EDITOR: ["list", "view", "create", "update", "duplicate"],
  VIEWER: ["list", "view"],
};

export function canManageForm(role: WorkspaceRole, capability: FormCapability) {
  return capabilities[role].includes(capability);
}

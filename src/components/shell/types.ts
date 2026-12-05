import type { WorkspaceRole } from "@/server/db/schema/workspaces";

export type ShellWorkspace = {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
};

export type ShellUser = {
  name: string;
  email: string;
  image: string | null;
};

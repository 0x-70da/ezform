export const ACTIVE_WORKSPACE_COOKIE = "formflow_active_workspace";

export const ACTIVE_WORKSPACE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const activeWorkspaceCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: ACTIVE_WORKSPACE_COOKIE_MAX_AGE,
};

export type ActiveWorkspaceCandidate = {
  id: string;
  name: string;
};

/**
 * Chooses the active workspace from the user's authorized memberships.
 *
 * A cookie value is only a preference: it is honored when it matches a current
 * membership, otherwise the first membership in stable name/id order wins.
 */
export function pickActiveWorkspace<T extends ActiveWorkspaceCandidate>(
  memberships: readonly T[],
  cookieValue: string | undefined,
): T | undefined {
  if (memberships.length === 0) {
    return undefined;
  }

  if (cookieValue) {
    const match = memberships.find(
      (membership) => membership.id === cookieValue,
    );
    if (match) {
      return match;
    }
  }

  return [...memberships].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
      a.id.localeCompare(b.id),
  )[0];
}

const tokenPattern = /^[a-f0-9]{64}$/i;

export function getInvitationCallback(value: string | undefined) {
  if (!value) {
    return "/dashboard";
  }

  try {
    const url = new URL(value, "https://formflow.invalid");
    const token = url.searchParams.get("token");
    if (
      url.origin === "https://formflow.invalid" &&
      url.pathname === "/invitations/accept" &&
      token &&
      tokenPattern.test(token)
    ) {
      return `${url.pathname}?token=${token.toLowerCase()}`;
    }
  } catch {
    return "/dashboard";
  }

  return "/dashboard";
}

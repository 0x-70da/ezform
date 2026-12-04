const safeMessages: Record<string, string> = {
  EMAIL_NOT_VERIFIED: "Verify your email address before signing in.",
  INVALID_EMAIL_OR_PASSWORD: "Email or password is incorrect.",
  RATE_LIMITED: "Too many attempts. Wait a moment and try again.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "We couldn't create an account with those details.",
};

export function getAuthErrorMessage(error: unknown, fallback: string) {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  if (
    "code" in error &&
    typeof error.code === "string" &&
    safeMessages[error.code]
  ) {
    return safeMessages[error.code];
  }

  if ("status" in error && error.status === 429) {
    return safeMessages.RATE_LIMITED;
  }

  return fallback;
}

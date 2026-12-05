import "server-only";
import { Resend } from "resend";
import { getServerEnv } from "../env";
import { captureAuthEmail } from "./test-email-store";

type AuthEmailType =
  "verification" | "password-reset" | "signup-attempt" | "workspace-invitation";

const emailContent: Record<
  AuthEmailType,
  { subject: string; title: string; action: string }
> = {
  verification: {
    subject: "Verify your FormFlow email",
    title: "Verify your email address",
    action: "Verify email",
  },
  "password-reset": {
    subject: "Reset your FormFlow password",
    title: "Reset your password",
    action: "Choose a new password",
  },
  "signup-attempt": {
    subject: "FormFlow sign-up attempt",
    title: "Someone tried to sign up with your email",
    action: "Sign in to your account",
  },
  "workspace-invitation": {
    subject: "You have been invited to a FormFlow workspace",
    title: "Join a FormFlow workspace",
    action: "Review invitation",
  },
};

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

export async function sendAuthEmail(
  type: AuthEmailType,
  recipient: string,
  url?: string,
) {
  const env = getServerEnv();

  if (env.AUTH_EMAIL_TEST_MODE) {
    captureAuthEmail({ recipient, type, url });
    return;
  }

  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error(
      "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  const content = emailContent[type];
  const safeUrl = url ? escapeHtml(url) : undefined;
  const actionLink = safeUrl
    ? `<p><a href="${safeUrl}" style="display:inline-block;padding:12px 18px;background:#047857;color:#fff;text-decoration:none;border-radius:8px">${content.action}</a></p>`
    : "";
  const textLink = url ? `\n\nOpen this link to continue: ${url}` : "";
  const message =
    type === "signup-attempt"
      ? "If you already have a FormFlow account, sign in or reset your password. If this wasn't you, you can safely ignore this email."
      : "Use the button below to continue to FormFlow. If you did not request this, you can ignore this email.";
  const htmlMessage =
    type === "signup-attempt"
      ? "If you already have a FormFlow account, sign in or reset your password. If this wasn't you, you can safely ignore this email."
      : "Use the button below to continue to FormFlow.";
  const htmlFooter =
    type === "signup-attempt"
      ? ""
      : "<p>If you did not request this, you can ignore this email.</p>";
  const resend = new Resend(env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: [recipient],
    subject: content.subject,
    text: `${content.title}\n\n${message}${textLink}`,
    html: `<main style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a"><h1 style="font-size:24px">${content.title}</h1><p>${htmlMessage}</p>${actionLink}${htmlFooter}</main>`,
  });

  if (error || !data) {
    throw new Error(
      `Resend email delivery failed (${error?.name ?? "UnknownError"}).`,
    );
  }
}

export async function sendWorkspaceInvitationEmail(
  recipient: string,
  workspaceName: string,
  url: string,
) {
  const env = getServerEnv();

  if (env.AUTH_EMAIL_TEST_MODE) {
    captureAuthEmail({ recipient, type: "workspace-invitation", url });
    return;
  }

  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error(
      "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  const safeWorkspaceName = escapeHtml(workspaceName);
  const safeUrl = escapeHtml(url);
  const resend = new Resend(env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: [recipient],
    subject: emailContent["workspace-invitation"].subject,
    text: `You have been invited to join ${workspaceName} on FormFlow.\n\nReview your invitation: ${url}\n\nIf you were not expecting this invitation, you can ignore this message.`,
    html: `<main style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a"><h1 style="font-size:24px">Join ${safeWorkspaceName} on FormFlow</h1><p>You have been invited to join this workspace.</p><p><a href="${safeUrl}" style="display:inline-block;padding:12px 18px;background:#047857;color:#fff;text-decoration:none;border-radius:8px">Review invitation</a></p><p>If you were not expecting this invitation, you can ignore this message.</p></main>`,
  });

  if (error || !data) {
    throw new Error(
      `Resend invitation delivery failed (${error?.name ?? "UnknownError"}).`,
    );
  }
}

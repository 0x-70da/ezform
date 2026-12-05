import "server-only";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { db } from "../db/client";
import { account, rateLimit, session, verification } from "../db/schema/auth";
import { user } from "../db/schema/users";
import { getServerEnv } from "../env";
import { ensureDefaultWorkspace } from "../modules/workspaces/workspace.service";
import { sendAuthEmail } from "./email";

const env = getServerEnv();
const trustedOrigins = [
  new URL(env.BETTER_AUTH_URL).origin,
  ...env.BETTER_AUTH_TRUSTED_ORIGINS.map((origin) => new URL(origin).origin),
];
const endpointRateLimit = (max: number) => ({
  window: 60,
  max: env.AUTH_EMAIL_TEST_MODE ? 100 : max,
});

function sendEmailInBackground(
  type: "verification" | "password-reset" | "signup-attempt",
  recipient: string,
  url: string,
) {
  void sendAuthEmail(type, recipient, url).catch((error: unknown) => {
    console.error("Authentication email delivery failed.", {
      type,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  });
}

export const auth = betterAuth({
  appName: "FormFlow",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification, rateLimit },
    transaction: true,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 30 * 60,
    revokeSessionsOnPasswordReset: true,
    onExistingUserSignUp: async ({ user }) => {
      sendEmailInBackground(
        "signup-attempt",
        user.email,
        new URL("/login", env.BETTER_AUTH_URL).href,
      );
    },
    sendResetPassword: async ({ user, url }) => {
      sendEmailInBackground("password-reset", user.email, url);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: false,
    expiresIn: 60 * 60,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      sendEmailInBackground("verification", user.email, url);
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          await ensureDefaultWorkspace(createdUser.id);
        },
      },
    },
  },
  user: {
    changeEmail: { enabled: false },
    deleteUser: { enabled: false },
  },
  session: {
    expiresIn: 7 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
    cookieCache: { enabled: false },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": endpointRateLimit(5),
      "/sign-up/email": endpointRateLimit(3),
      "/request-password-reset": endpointRateLimit(3),
      "/send-verification-email": endpointRateLimit(3),
    },
  },
  advanced: {
    useSecureCookies: new URL(env.BETTER_AUTH_URL).protocol === "https:",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(env.BETTER_AUTH_URL).protocol === "https:",
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;

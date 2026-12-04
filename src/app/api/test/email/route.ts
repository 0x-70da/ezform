import { timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/server/env";
import { getCapturedAuthEmails } from "@/server/auth/test-email-store";

export async function GET(request: Request) {
  const env = getServerEnv();
  if (env.NODE_ENV === "production" || !env.AUTH_EMAIL_TEST_MODE) {
    return new Response(null, { status: 404 });
  }

  const providedSecret = request.headers.get("x-auth-test-secret");
  const expectedSecret = env.AUTH_TEST_EMAIL_SECRET;
  if (!providedSecret || !expectedSecret) {
    return new Response(null, { status: 404 });
  }

  const provided = Buffer.from(providedSecret);
  const expected = Buffer.from(expectedSecret);
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return new Response(null, { status: 404 });
  }

  const recipient =
    new URL(request.url).searchParams.get("recipient") ?? undefined;
  return Response.json({ emails: getCapturedAuthEmails(recipient) });
}

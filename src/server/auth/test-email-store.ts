export type CapturedAuthEmail = {
  recipient: string;
  type:
    | "verification"
    | "password-reset"
    | "signup-attempt"
    | "workspace-invitation";
  url?: string;
};

const testGlobal = globalThis as typeof globalThis & {
  __formFlowCapturedAuthEmails?: CapturedAuthEmail[];
};
const capturedEmails = (testGlobal.__formFlowCapturedAuthEmails ??= []);

export function captureAuthEmail(email: CapturedAuthEmail) {
  capturedEmails.push(email);
  if (capturedEmails.length > 100) {
    capturedEmails.shift();
  }
}

export function getCapturedAuthEmails(recipient?: string) {
  return capturedEmails.filter(
    (email) => !recipient || email.recipient === recipient,
  );
}

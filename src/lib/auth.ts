export const NEXT_PATH_COOKIE = "condica_next";
export const AUTH_ORIGIN_COOKIE = "condica_origin";

export function sanitizeNextPath(value: string | null | undefined): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/";
  }
  return value;
}

export function friendlyAuthMessage(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const message = raw.replace(/\+/g, " ").trim();
  if (!message) {
    return null;
  }
  if (/database error saving new user/i.test(message)) {
    return "Sign-in was rejected. Use an @stud.ase.ro account that has been added to the group allowlist.";
  }
  if (/email address not authorized/i.test(message)) {
    return "That email address is not authorized for this group.";
  }
  if (/unsupported provider.*not enabled|provider is not enabled/i.test(message)) {
    return "Google sign-in is not enabled in this Supabase project yet. Enable the Google provider, or use the magic link below.";
  }
  if (/error sending.*email|smtp/i.test(message)) {
    return "The sign-in email could not be sent. Check the Supabase SMTP settings, or use Google sign-in.";
  }
  return message;
}

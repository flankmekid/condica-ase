export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return "Something went wrong. Please try again.";
}

export function ensureNoError(
  error: { message: string; code?: string } | null,
  fallback = "The request failed."
): void {
  if (error) {
    if (error.code === "42501" && /permission denied for table/i.test(error.message)) {
      throw new Error(
        "The database roles are missing table privileges. Apply supabase/migrations/0002_grant_api_roles.sql in Supabase, then reload."
      );
    }
    throw new Error(error.message || fallback);
  }
}

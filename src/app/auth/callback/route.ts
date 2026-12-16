import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function loginErrorUrl(request: NextRequest, message: string): URL {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("error", message);
  return url;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const providerError =
    request.nextUrl.searchParams.get("error_description") ?? request.nextUrl.searchParams.get("error");

  if (providerError) {
    return NextResponse.redirect(loginErrorUrl(request, providerError));
  }
  if (!code) {
    return NextResponse.redirect(loginErrorUrl(request, "The sign-in link is incomplete. Request a new one."));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(loginErrorUrl(request, error.message));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sign-in could not be completed.";
    return NextResponse.redirect(loginErrorUrl(request, message));
  }

  const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
  const destination = new URL(next, request.nextUrl.origin);
  return NextResponse.redirect(destination);
}

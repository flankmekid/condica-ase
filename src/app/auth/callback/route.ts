import { NextResponse, type NextRequest } from "next/server";
import { NEXT_PATH_COOKIE, sanitizeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function loginErrorUrl(request: NextRequest, message: string): URL {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("error", message);
  return url;
}

function redirectAndClearNextCookie(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.cookies.set(NEXT_PATH_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}

function readNextCookie(request: NextRequest): string | null {
  const raw = request.cookies.get(NEXT_PATH_COOKIE)?.value;
  if (!raw) {
    return null;
  }
  try {
    return decodeURIComponent(raw);
  } catch (error) {
    void error;
    return null;
  }
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const providerError =
    request.nextUrl.searchParams.get("error_description") ?? request.nextUrl.searchParams.get("error");

  if (providerError) {
    return redirectAndClearNextCookie(loginErrorUrl(request, providerError));
  }
  if (!code) {
    return redirectAndClearNextCookie(
      loginErrorUrl(request, "The sign-in link is incomplete. Request a new one.")
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectAndClearNextCookie(loginErrorUrl(request, error.message));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sign-in could not be completed.";
    return redirectAndClearNextCookie(loginErrorUrl(request, message));
  }

  const queryNext = request.nextUrl.searchParams.get("next");
  const cookieNext = readNextCookie(request);
  const next = sanitizeNextPath(queryNext ?? cookieNext);
  return redirectAndClearNextCookie(new URL(next, request.nextUrl.origin));
}

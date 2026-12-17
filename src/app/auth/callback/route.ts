import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ORIGIN_COOKIE, NEXT_PATH_COOKIE, sanitizeNextPath } from "@/lib/auth";
import { getAppUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function readCookie(request: NextRequest, name: string): string | null {
  const raw = request.cookies.get(name)?.value;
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

function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.origin;
  } catch (error) {
    void error;
    return null;
  }
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function resolveReturnOrigin(request: NextRequest): string {
  const configuredOrigin = normalizeOrigin(getAppUrl());
  const browserOrigin = normalizeOrigin(readCookie(request, AUTH_ORIGIN_COOKIE));
  if (browserOrigin) {
    const hostname = new URL(browserOrigin).hostname;
    if (browserOrigin === configuredOrigin || isLoopbackHost(hostname)) {
      return browserOrigin;
    }
  }
  return configuredOrigin ?? request.nextUrl.origin;
}

function loginErrorUrl(request: NextRequest, message: string): URL {
  const url = new URL("/login", resolveReturnOrigin(request));
  url.searchParams.set("error", message);
  return url;
}

function redirectAndClearAuthCookies(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  for (const name of [NEXT_PATH_COOKIE, AUTH_ORIGIN_COOKIE]) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const providerError =
    request.nextUrl.searchParams.get("error_description") ?? request.nextUrl.searchParams.get("error");

  if (providerError) {
    return redirectAndClearAuthCookies(loginErrorUrl(request, providerError));
  }
  if (!code) {
    return redirectAndClearAuthCookies(
      loginErrorUrl(request, "The sign-in link is incomplete. Request a new one.")
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectAndClearAuthCookies(loginErrorUrl(request, error.message));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sign-in could not be completed.";
    return redirectAndClearAuthCookies(loginErrorUrl(request, message));
  }

  const queryNext = request.nextUrl.searchParams.get("next");
  const cookieNext = readCookie(request, NEXT_PATH_COOKIE);
  const next = sanitizeNextPath(queryNext ?? cookieNext);
  const destination = new URL(next, resolveReturnOrigin(request));
  return redirectAndClearAuthCookies(destination);
}

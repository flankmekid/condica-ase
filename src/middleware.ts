import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/auth";
import { CONFIG_ERROR_MESSAGE } from "@/lib/env";
import { refreshSupabaseSession } from "@/lib/supabase/middleware";

const PUBLIC_ASSETS = new Set([
  "/manifest.webmanifest",
  "/sw.js",
  "/theme.js",
  "/robots.txt",
  "/favicon.ico",
  "/icon.svg",
  "/apple-icon.png"
]);

function isPublicAsset(pathname: string): boolean {
  return PUBLIC_ASSETS.has(pathname) || pathname.startsWith("/icons/") || pathname.startsWith("/_next/");
}

function redirectWithCookies(url: URL, source: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  for (const cookie of source.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/api/reminders/due" || isPublicAsset(pathname)) {
    return NextResponse.next();
  }

  const isLogin = pathname === "/login";
  const isCallback = pathname === "/auth/callback";
  const session = await refreshSupabaseSession(request);

  if (!session.configured) {
    if (isLogin) {
      return session.response;
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("error", CONFIG_ERROR_MESSAGE);
    return redirectWithCookies(loginUrl, session.response);
  }

  if (isCallback) {
    return session.response;
  }

  if (isLogin) {
    if (session.user) {
      const next = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
      return redirectWithCookies(new URL(next, request.url), session.response);
    }
    return session.response;
  }

  if (!session.user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return redirectWithCookies(loginUrl, session.response);
  }

  return session.response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};

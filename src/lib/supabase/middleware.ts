import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/db";
import { readPublicEnv } from "@/lib/env";

export type SessionRefreshResult = {
  response: NextResponse;
  user: User | null;
  configured: boolean;
};

export async function refreshSupabaseSession(request: NextRequest): Promise<SessionRefreshResult> {
  const env = readPublicEnv();
  let response = NextResponse.next({ request });
  if (!env.configured) {
    return { response, user: null, configured: false };
  }
  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          request.cookies.set(cookie.name, cookie.value);
        }
        response = NextResponse.next({ request });
        for (const cookie of cookiesToSet) {
          response.cookies.set(cookie.name, cookie.value, cookie.options);
        }
      }
    }
  });
  const { data } = await supabase.auth.getUser();
  return { response, user: data.user, configured: true };
}
